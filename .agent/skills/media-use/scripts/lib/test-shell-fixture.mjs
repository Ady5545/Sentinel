// DevForge test support. Windows cannot execute a POSIX shebang directly.
// Redirect only the fixture command, keeping the real argument array and output.
import child from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";

export function shellFixture(command, file, method = "execFileSync") {
  if (process.platform !== "win32") return () => {};
  const shell = join(process.env.ProgramFiles, "Git", "bin", "bash.exe");
  const original = child[method];
  child[method] = (bin, args, opts) => bin === command
    ? original(shell, ["--noprofile", "--norc", file, ...args], opts)
    : original(bin, args, opts);
  syncBuiltinESMExports();
  return () => {
    child[method] = original;
    syncBuiltinESMExports();
  };
}
