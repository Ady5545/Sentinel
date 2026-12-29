// Modified by DevForge from heygen-com/hyperframes.
// Media downloads use public HTTP(S) URLs. Validate every redirect target;
// a provider result must meet the same host policy as a direct ingest URL.
// Public HTTPS-to-HTTP redirects are allowed, matching direct HTTP support.
// A host name is resolved once and the connection dials that checked address.

import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { Readable } from "node:stream";

const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
])
  blocked.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["100::", 64], // discard only
  ["100:0:0:1::", 64], // dummy prefix
  ["2001::", 23], // IETF protocol assignments, minus globallyReachable below
  ["2001:db8::", 32],
  ["3fff::", 20], // documentation
  ["5f00::", 16], // SRv6 SIDs
  ["::", 96], // deprecated IPv4-compatible
  ["64:ff9b:1::", 48], // local-use translation
])
  blocked.addSubnet(network, prefix, "ipv6");
// IANA's globally reachable allocations inside 2001::/23.
const globallyReachable = new BlockList();
for (const [network, prefix] of [
  ["2001:1::1", 128], // PCP anycast
  ["2001:1::2", 128], // TURN anycast
  ["2001:1::3", 128], // DNS-SD SRP anycast
  ["2001:3::", 32], // AMT
  ["2001:4:112::", 48], // AS112-v6
  ["2001:20::", 28], // ORCHIDv2
  ["2001:30::", 28], // drone remote ID
])
  globallyReachable.addSubnet(network, prefix, "ipv6");

export function isPublicMediaUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.replace(/\.$/, "");
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    )
      return false;
    const address = host.replace(/^\[|\]$/g, "");
    return isIP(address) === 0 || !isBlockedAddress(address);
  } catch {
    return false;
  }
}

function isBlockedAddress(address) {
  const bare = address.split("%")[0];
  const family = isIP(bare);
  if (family === 0) return true;
  if (family === 6 && globallyReachable.check(bare, "ipv6")) return false;
  if (blocked.check(bare, family === 4 ? "ipv4" : "ipv6")) return true;
  const embedded = family === 6 && embeddedIPv4(bare);
  return !!embedded && blocked.check(embedded, "ipv4");
}

// NAT64 (64:ff9b::/96) and 6to4 (2002::/16) reach the IPv4 address they carry, so
// that address is judged; DNS64 networks still reach public hosts.
function embeddedIPv4(address) {
  // URL parsing normalizes to hex groups with at most one "::".
  const [head, tail] = new URL(`http://[${address}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? [] : Array(8 - left.length - right.length).fill("0");
  const groups = [...left, ...zeros, ...right].map((group) => parseInt(group, 16));
  let pair;
  if (groups[0] === 0x2002) pair = groups.slice(1, 3);
  else if (groups[0] === 0x64 && groups[1] === 0xff9b && groups.slice(2, 6).every((g) => g === 0))
    pair = groups.slice(6);
  return pair?.flatMap((g) => [g >> 8, g & 255]).join(".");
}

function publicOnlyLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (error, answers) => {
    if (error) return callback(error);
    if (answers.length === 0 || answers.some((a) => isBlockedAddress(a.address)))
      return callback(new Error("Media download blocked: host resolves to a non-public address"));
    if (options.all) return callback(null, answers);
    callback(null, answers[0].address, answers[0].family);
  });
}

// Node resolves the opt-in and its proxy lists inside its dispatcher, and the env may
// have changed since, so ask Node's env proxy dispatcher which agent it would hand this
// URL to: the agents are stubbed for one synchronous dispatch, and nothing is sent. Any
// other dispatcher that is not a direct Agent is treated as proxied and never called.
// Accepted limit: an application class that is itself named "Agent" reads as direct.
function envProxyApplies({ origin }) {
  const dispatcher = globalThis[Symbol.for("undici.globalDispatcher.1")];
  if (!dispatcher || dispatcher.constructor.name === "Agent") return false;
  const agents = Object.getOwnPropertySymbols(dispatcher)
    .filter((key) => key.description?.endsWith("proxy agent"))
    .map((key) => [key, dispatcher[key]]);
  if (dispatcher.constructor.name !== "EnvHttpProxyAgent" || agents.length !== 3) return true;
  let direct = false;
  try {
    for (const [key, agent] of agents)
      dispatcher[key] = {
        dispatch: () => (direct = agent.constructor.name === "Agent"),
      };
    dispatcher.dispatch({ origin, path: "/", method: "GET" }, { onError() {} });
  } finally {
    for (const [key, agent] of agents) dispatcher[key] = agent;
  }
  return !direct;
}

function publicFetch(url, { method = "GET", signal } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    if (envProxyApplies(target))
      return reject(
        new Error("Media download failed: this checked transport does not support proxies"),
      );
    const client = target.protocol === "https:" ? https : http;
    // Without a caller signal, keep Undici's header and body inactivity limits.
    const limit = signal ? 0 : mediaTransport.timeoutMs;
    const timedOut = () => new Error("Media download timed out");
    let timer;
    const request = client.request(
      target,
      {
        method,
        signal,
        agent: false,
        lookup: publicOnlyLookup,
        headers: { accept: "*/*", "accept-encoding": "identity", "user-agent": "node" },
      },
      (res) => {
        clearTimeout(timer);
        const headers = new Headers();
        for (const [name, value] of Object.entries(res.headers))
          for (const one of [value].flat()) if (one !== undefined) headers.append(name, one);
        const ok = res.statusCode >= 200 && res.statusCode < 300;
        // No caller reads a redirect or error body, so it is dropped here.
        const empty = !ok || method === "HEAD" || [204, 205].includes(res.statusCode);
        try {
          const encoding = res.headers["content-encoding"]?.trim().toLowerCase();
          if (!empty && encoding && encoding !== "identity")
            throw new Error(`Media download failed: unsupported content-encoding "${encoding}"`);
          if (!empty && limit) res.setTimeout(limit, () => res.destroy(timedOut()));
          const body = empty
            ? null
            : Readable.toWeb(res, {
                strategy: new ByteLengthQueuingStrategy({
                  highWaterMark: res.readableHighWaterMark,
                }),
              });
          resolve(
            new Response(body, { status: res.statusCode, statusText: res.statusMessage, headers }),
          );
          if (empty) res.destroy();
        } catch (error) {
          res.destroy();
          reject(error);
        }
      },
    );
    if (limit) timer = setTimeout(() => request.destroy(timedOut()), limit);
    request.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    request.end();
  });
}

// Tests replace `fetch` here; every default download goes through it.
export const mediaTransport = { fetch: publicFetch, timeoutMs: 300_000 };

export async function fetchMedia(
  url,
  { method = "GET", signal, fetchImpl = mediaTransport.fetch } = {},
) {
  let current = String(url);
  for (let hop = 0; hop <= 5; hop++) {
    if (!isPublicMediaUrl(current))
      throw new Error("Media download blocked: URL is not public HTTP(S)");
    const response = await fetchImpl(current, { method, signal, redirect: "manual" });
    if (!(response.status >= 300 && response.status < 400)) return response;
    const location = response.headers.get("location");
    if (!location) return response;
    await response.body?.cancel();
    current = new URL(location, current).href;
  }
  throw new Error("Media download exceeded redirect limit");
}
