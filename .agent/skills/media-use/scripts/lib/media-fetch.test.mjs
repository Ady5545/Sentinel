// Modified by DevForge from heygen-com/hyperframes.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import dns from "node:dns";
import http, { createServer } from "node:http";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { promisify } from "node:util";
import { fetchMedia, isPublicMediaUrl, mediaTransport } from "./media-fetch.mjs";
import { freezeUrl } from "./freeze.mjs";
import { downloadTo } from "../../audio/scripts/lib/heygen.mjs";
import { synthesizeHeygen } from "../../audio/scripts/lib/tts.mjs";
import { faviconSearch } from "./logo-provider.mjs";

test("blocks private, reserved, alternate-encoded and mapped hosts", () => {
  for (const host of [
    "localhost",
    "localhost.",
    "a.localhost",
    "svc.internal",
    "svc.local",
    "127.1",
    "2130706433",
    "0x7f000001",
    "10.0.0.1",
    "169.254.169.254",
    "100.100.100.200",
    "192.168.1.1",
    "172.31.0.1",
    "224.0.0.1",
    "[::]",
    "[::1]",
    "[::ffff:127.0.0.1]",
    "[::ffff:a00:1]",
    "[fe80::1]",
    "[fd00::1]",
    "[ff02::1]",
  ]) {
    assert.equal(isPublicMediaUrl(`https://${host}/asset`), false, host);
  }
  for (const url of [
    "https://cdn.example/asset.cube",
    "http://example.com/clip.mp4",
    "https://8.8.8.8/a",
    "https://[::ffff:8.8.8.8]/a",
  ])
    assert.equal(isPublicMediaUrl(url), true, url);
  assert.equal(isPublicMediaUrl("file:///tmp/a.mp4"), false);
});

test("follows public relative redirects manually and forwards cancellation", async () => {
  const calls = [];
  const signal = new AbortController().signal;
  const response = await fetchMedia("https://cdn.example/a", {
    method: "HEAD",
    signal,
    fetchImpl: async (url, options) => {
      calls.push(url);
      assert.equal(options.redirect, "manual");
      assert.equal(options.signal, signal);
      assert.equal(options.method, "HEAD");
      return calls.length === 1
        ? new Response(null, { status: 302, headers: { location: "/b" } })
        : new Response("media");
    },
  });
  assert.deepEqual(calls, ["https://cdn.example/a", "https://cdn.example/b"]);
  assert.equal(await response.text(), "media");
});

test("rejects private redirect targets before requesting them and cancels redirect bodies", async () => {
  let calls = 0;
  let cancelled = false;
  await assert.rejects(
    fetchMedia("https://cdn.example/a", {
      fetchImpl: async () => {
        calls++;
        return new Response(
          new ReadableStream({
            cancel() {
              cancelled = true;
            },
          }),
          {
            status: 302,
            headers: { location: "http://169.254.169.254/latest/meta-data" },
          },
        );
      },
    }),
    /blocked/,
  );
  assert.equal(calls, 1);
  assert.equal(cancelled, true);
});

test("refuses a public-looking name that resolves to a private address without connecting", async (t) => {
  let served = 0;
  const server = createServer((_req, res) => {
    served++;
    res.end("private");
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const realLookup = dns.lookup;
  t.mock.method(dns, "lookup", (host, options, callback) =>
    host === "media.example"
      ? callback(null, options?.all ? [{ address: "127.0.0.1", family: 4 }] : "127.0.0.1", 4)
      : realLookup(host, options, callback),
  );
  await assert.rejects(
    fetchMedia(`http://media.example:${server.address().port}/clip.mp4`),
    /non-public address/,
  );
  assert.equal(served, 0);
});

test("every download opens its own connection, so a reused socket never skips the address check", async (t) => {
  const server = createServer((_req, res) => res.end("media"));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const realLookup = dns.lookup;
  t.mock.method(dns, "lookup", (host, options, callback) =>
    host === "media.example"
      ? callback(null, options?.all ? [{ address: "127.0.0.1", family: 4 }] : "127.0.0.1", 4)
      : realLookup(host, options, callback),
  );
  const seen = [];
  const request = http.request;
  t.mock.method(http, "request", (url, options, callback) => {
    seen.push(options);
    return request(url, options, callback);
  });
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      fetchMedia(`http://media.example:${server.address().port}/a`),
      /non-public/,
    );
  assert.equal(seen.length, 2);
  for (const options of seen) {
    assert.equal(options.agent, false);
    assert.equal(typeof options.lookup, "function");
  }
});

test("bounds redirect loops", async () => {
  let calls = 0;
  await assert.rejects(
    fetchMedia("https://cdn.example/a", {
      fetchImpl: async () => {
        calls++;
        return new Response(null, { status: 302, headers: { location: "/a" } });
      },
    }),
    /redirect limit/,
  );
  assert.equal(calls, 6);
});

test("freeze refuses a public-to-private redirect without writing response bytes", async (t) => {
  routeDownloadsToFetch(t);
  const dir = mkdtempSync(join(tmpdir(), "hf-freeze-redirect-"));
  t.mock.method(globalThis, "fetch", async (_url, options) =>
    options?.redirect === "manual"
      ? new Response(null, { status: 302, headers: { location: "http://127.0.0.1/private.mp4" } })
      : new Response("private response"),
  );
  try {
    await assert.rejects(freezeUrl("https://cdn.example/a.mp4", join(dir, "out.mp4")), /blocked/);
    assert.deepEqual(readdirSync(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

for (const entry of ["heygen audio", "tts mp3", "tts wav", "favicon"]) {
  test(`${entry} blocks private redirects before saving or transcoding`, async (t) => {
    routeDownloadsToFetch(t);
    const dir = mkdtempSync(join(tmpdir(), "hf-provider-redirect-"));
    const requests = [];
    const fetchImpl = t.mock.method(globalThis, "fetch", async (url, options) => {
      requests.push(url);
      return options?.redirect === "manual"
        ? new Response(null, {
            status: 302,
            headers: { location: "http://169.254.169.254/private" },
          })
        : new Response(new Uint8Array(600));
    });
    try {
      if (entry === "heygen audio") {
        await assert.rejects(
          downloadTo("https://cdn.example/audio", join(dir, "audio.mp3")),
          /blocked/,
        );
      } else if (entry === "favicon") {
        assert.equal(await faviconSearch("GitHub logo"), null);
      } else {
        const result = await synthesizeHeygen(
          {
            text: "hi",
            voiceId: "v1",
            lang: "en",
            speed: 1,
            wavAbs: join(dir, entry === "tts wav" ? "audio.wav" : "audio.mp3"),
          },
          {
            heygenAuthHeaders: () => ({}),
            heygenJSON: async () => ({ data: { audio_url: "https://cdn.example/audio" } }),
            fetch: fetchImpl,
            transcodeToWav: () => assert.fail("private bytes must not reach ffmpeg"),
          },
        );
        assert.equal(result.ok, false);
        assert.match(result.error, /blocked/);
      }
      assert.equal(requests.length, 1);
      assert.deepEqual(readdirSync(dir), []);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// Default downloads bypass globalThis.fetch; point the transport at the test's stub.
function routeDownloadsToFetch(t) {
  t.mock.method(mediaTransport, "fetch", (url, init) => globalThis.fetch(url, init));
}

// Serves a local handler as a "public" host: DNS answers with a public address once
// (a private one afterwards), and only the final dial is rerouted to loopback.
async function publicOrigin(t, handler) {
  const server = createServer(handler);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const seen = { lookups: 0, dialled: [] };
  const realLookup = dns.lookup;
  t.mock.method(dns, "lookup", (host, options, callback) => {
    if (host !== "media.example") return realLookup(host, options, callback);
    const address = seen.lookups++ === 0 ? "93.184.216.34" : "10.0.0.1";
    callback(null, [{ address, family: 4 }]);
  });
  const connect = http.Agent.prototype.createConnection;
  t.mock.method(http.Agent.prototype, "createConnection", function (options, callback) {
    const lookup = (host, opts, done) =>
      options.lookup(host, opts, (error, address, family) => {
        if (error) return done(error);
        seen.dialled.push(...[address].flat().map((a) => a.address ?? a));
        if (opts.all) return done(null, [{ address: "127.0.0.1", family: 4 }]);
        done(null, "127.0.0.1", family);
      });
    return connect.call(this, { ...options, lookup }, callback);
  });
  return { seen, url: `http://media.example:${server.address().port}/clip.mp4` };
}

// Sends headers and part of a body, then leaves the response open: only the client
// can close the socket, and `closed` resolves when it does.
async function openOrigin(t, status, headers) {
  let close;
  const closed = new Promise((done) => (close = done));
  const origin = await publicOrigin(t, (req, res) => {
    req.socket.once("close", close);
    res.writeHead(status, headers);
    res.write("body");
  });
  return { ...origin, closed };
}

function shortTimeout(t) {
  const before = mediaTransport.timeoutMs;
  mediaTransport.timeoutMs = 100;
  t.after(() => (mediaTransport.timeoutMs = before));
}

test("resolves once and dials the checked address", async (t) => {
  let encoding;
  const { url, seen } = await publicOrigin(t, (req, res) => {
    encoding = req.headers["accept-encoding"];
    res.end("media");
  });
  const response = await fetchMedia(url);
  assert.equal(await response.text(), "media");
  assert.equal(seen.lookups, 1);
  assert.deepEqual(seen.dialled, ["93.184.216.34"]);
  assert.equal(encoding, "identity");
});

test("judges translated and deprecated IPv6 addresses by where they lead", () => {
  for (const host of [
    "::7f00:1",
    "::8.8.8.8",
    "64:ff9b:1::808:808",
    "64:ff9b::127.0.0.1",
    "64:ff9b::a9fe:a9fe",
    "2002:a00:1::",
    "2002:c0a8:101::1",
    "::ffff:192.168.0.1",
  ])
    assert.equal(isPublicMediaUrl(`https://[${host}]/a`), false, host);
  for (const host of ["64:ff9b::808:808", "2002:808:808::1", "2606:4700::1111"])
    assert.equal(isPublicMediaUrl(`https://[${host}]/a`), true, host);
});

test("blocks IANA special-purpose IPv6 ranges that are not globally reachable", () => {
  for (const host of ["100::1", "100:0:0:1::1", "2001:2::1", "2001:10::1", "3fff::1", "3fff:fff::1", "5f00::1", "2001:100::1", "2001::1", "2001:1::4", "2001:1ff:ffff::1"])
    assert.equal(isPublicMediaUrl(`https://[${host}]/a`), false, host);
  for (const host of ["2001:1::1", "2001:1::3", "2001:3::1", "2001:4:112::1", "2001:20::1", "2001:30::1", "2001:200::1", "3fff:1000::1"])
    assert.equal(isPublicMediaUrl(`https://[${host}]/a`), true, host);
});

test("rejects URL credentials on the first URL and on redirects", async () => {
  for (const url of ["https://user@cdn.example/a", "http://:secret@cdn.example/a"])
    assert.equal(isPublicMediaUrl(url), false, url);
  let calls = 0;
  await assert.rejects(
    fetchMedia("https://cdn.example/a", {
      fetchImpl: async () => {
        calls++;
        return new Response(null, {
          status: 302,
          headers: { location: "https://user:pw@cdn.example/b" },
        });
      },
    }),
    /blocked/,
  );
  assert.equal(calls, 1);
});

test("refuses encoded bodies instead of saving compressed bytes", async (t) => {
  const { url } = await publicOrigin(t, (_req, res) => {
    res.writeHead(200, { "content-encoding": "gzip" });
    res.end("compressed");
  });
  await assert.rejects(fetchMedia(url), /unsupported content-encoding "gzip"/);
});

test("drops error bodies without queueing them", { timeout: 2000 }, async (t) => {
  const { url, closed } = await openOrigin(t, 404);
  const spy = t.mock.method(Readable, "toWeb");
  const missing = await fetchMedia(url, { fetchImpl: (u) => mediaTransport.fetch(u) });
  assert.equal(missing.status, 404);
  assert.equal(missing.body, null);
  assert.equal(spy.mock.callCount(), 0);
  await closed;
});

test("closes the connection when the advertised size is over the cap", { timeout: 2000 }, async (t) => {
  const { url, closed } = await openOrigin(t, 200, { "content-length": 256 * 1024 * 1024 + 1 });
  const dir = mkdtempSync(join(tmpdir(), "hf-freeze-oversize-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  await assert.rejects(freezeUrl(url, join(dir, "out.mp4")), /exceeds/);
  assert.deepEqual(readdirSync(dir), []);
  await closed;
});

test("queues response bodies by byte length", async (t) => {
  const { url } = await publicOrigin(t, (_req, res) => res.end("body"));
  const spy = t.mock.method(Readable, "toWeb");
  assert.equal(await (await fetchMedia(url)).text(), "body");
  const { strategy } = spy.mock.calls[0].arguments[1];
  assert.equal(strategy.size(new Uint8Array(10)), 10);
});

test("times out when headers never arrive", { timeout: 2000 }, async (t) => {
  const { url } = await publicOrigin(t, () => {});
  shortTimeout(t);
  await assert.rejects(fetchMedia(url), /timed out/);
});

test("times out when the body stalls", { timeout: 2000 }, async (t) => {
  const { url } = await publicOrigin(t, (_req, res) => res.write("partial"));
  shortTimeout(t);
  const response = await fetchMedia(url);
  await assert.rejects(response.text(), /timed out/);
});

// Node installs its env proxy at startup, so each case needs its own process. The
// child runs the checked transport, then Node's own fetch against a loopback proxy,
// and both must agree. DNS is stubbed and every socket stays on loopback.
const proxyChild = `
import dns from "node:dns";
import http from "node:http";
if (process.env.DROP_PROXY) delete process.env.HTTP_PROXY;
// A runtime proxy keeps its own NO_PROXY list; the env is changed after it.
const runtime = () => {
  http.setGlobalProxyFromEnv({ HTTP_PROXY: process.env.HTTP_PROXY, NO_PROXY: "other.example" });
  process.env.NO_PROXY = "media.example";
};
if (process.env.RUNTIME_PROXY === "before-import") runtime();
const { fetchMedia } = await import(process.env.MEDIA_FETCH);
if (process.env.RUNTIME_PROXY === "after-import") runtime();
let lookups = 0;
let node = false;
dns.lookup = (host, options, callback) => {
  if (node) return callback(Object.assign(new Error("stubbed"), { code: "ENOTFOUND" }));
  lookups++;
  callback(null, [{ address: "93.184.216.34", family: 4 }]);
};
const connect = http.Agent.prototype.createConnection;
http.Agent.prototype.createConnection = function (options, callback) {
  const lookup = (host, opts, done) =>
    options.lookup(host, opts, (error) => {
      if (error) return done(error);
      if (opts.all) return done(null, [{ address: "127.0.0.1", family: 4 }]);
      done(null, "127.0.0.1", 4);
    });
  return connect.call(this, { ...options, port: Number(process.env.ORIGIN_PORT), lookup }, callback);
};
const url = process.env.TARGET_URL;
let body = "";
let error = "";
try {
  body = await (await fetchMedia(url, { signal: AbortSignal.timeout(3000) })).text();
} catch (thrown) {
  error = thrown.message;
}
node = true;
await fetch(url, { signal: AbortSignal.timeout(3000) }).catch(() => {});
console.log(JSON.stringify({ lookups, body, error }));
`;

const on = { NODE_USE_ENV_PROXY: "1" };
const proxyCases = [
  // [label, proxied, { env, args, url, proxyVar }]
  ["env opt-in", true, { env: on }],
  ["no opt-in", false, {}],
  ["no proxy variable", false, { env: on, proxyVar: null }],
  ["HTTPS falls back to HTTP_PROXY", true, { env: on, url: "https://media.example/a" }],
  ["HTTP ignores HTTPS_PROXY", false, { env: on, proxyVar: "HTTPS_PROXY" }],
  ["variable removed after startup", true, { env: { ...on, DROP_PROXY: "1" } }],
  ["command-line flag", true, { args: ["--use-env-proxy"] }],
  ["later --no flag wins", false, { args: ["--use-env-proxy", "--no-use-env-proxy"] }],
  ["later --use flag wins", true, { args: ["--no-use-env-proxy", "--use-env-proxy"] }],
  ["--no flag beats env", false, { env: on, args: ["--no-use-env-proxy"] }],
  ["command line beats NODE_OPTIONS off", false, { env: { NODE_OPTIONS: "--use-env-proxy" }, args: ["--no-use-env-proxy"] }],
  ["command line beats NODE_OPTIONS on", true, { env: { NODE_OPTIONS: "--no-use-env-proxy" }, args: ["--use-env-proxy"] }],
  ["quoted NODE_OPTIONS flag", true, { env: { NODE_OPTIONS: '"--use-env-proxy"' } }],
  ["underscore NODE_OPTIONS flag", true, { env: { NODE_OPTIONS: "--use_env_proxy" } }],
  // Older Node has no runtime proxy API.
  ...(http.setGlobalProxyFromEnv
    ? [
        ["runtime proxy", true, { env: { RUNTIME_PROXY: "after-import" } }],
        ["runtime proxy before import", true, { env: { RUNTIME_PROXY: "before-import" } }],
        ["runtime proxy replaces startup", true, { env: { ...on, RUNTIME_PROXY: "after-import" } }],
      ]
    : []),
  ...[
    ["example", false],
    [".media.example", false],
    ["*.media.example", false],
    ["other.test media.example", false],
    ["other.test,\\tMEDIA.EXAMPLE", false],
    ["media.example:80", false],
    ["*", false],
    ["ia.example", true],
    ["media.example:8080", true],
    ["*media.example", true],
    ["other.test;media.example", true],
    ["other.test,*", true],
  ].map(([noProxy, proxied]) => [
    `NO_PROXY=${JSON.stringify(noProxy)}`,
    proxied,
    { env: { ...on, NO_PROXY: noProxy.replace("\\t", "\t") } },
  ]),
];

test("fails before DNS exactly where Node's own fetch would proxy", async (t) => {
  let proxyHits = 0;
  const proxy = createServer((_req, res) => {
    proxyHits++;
    res.end();
  });
  proxy.on("connect", (_req, socket) => {
    proxyHits++;
    socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
  });
  const origin = createServer((_req, res) => res.end("media"));
  for (const server of [proxy, origin]) {
    await new Promise((done) => server.listen(0, "127.0.0.1", done));
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
  }
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/proxy|^node_options$/i.test(name)),
  );
  for (const [label, proxied, options] of proxyCases) {
    const { env = {}, args = [], url = "http://media.example/a", proxyVar = "HTTP_PROXY" } = options;
    proxyHits = 0;
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [...args, "--input-type=module", "-e", proxyChild],
      {
        timeout: 15_000,
        env: {
          ...clean,
          ...(proxyVar && { [proxyVar]: `http://127.0.0.1:${proxy.address().port}` }),
          ...env,
          MEDIA_FETCH: new URL("./media-fetch.mjs", import.meta.url).href,
          ORIGIN_PORT: String(origin.address().port),
          TARGET_URL: url,
        },
      },
    );
    const got = JSON.parse(stdout);
    assert.equal(proxyHits > 0, proxied, `${label}: what Node's fetch did`);
    if (proxied) {
      assert.match(got.error, /does not support proxies/, label);
      assert.equal(got.lookups, 0, label);
    } else {
      assert.doesNotMatch(got.error, /does not support proxies/, label);
      assert.equal(got.lookups, 1, label);
      if (url.startsWith("http:")) assert.equal(got.body, "media", label);
    }
  }
});

test("refuses an unrecognised dispatcher without calling it", async (t) => {
  const key = Symbol.for("undici.globalDispatcher.1");
  const saved = globalThis[key];
  t.after(() => (globalThis[key] = saved));
  let calls = 0;
  globalThis[key] = new (class Wrapper {
    dispatch() {
      calls++;
    }
  })();
  await assert.rejects(fetchMedia("http://media.example/a"), /does not support proxies/);
  assert.equal(calls, 0);
});
