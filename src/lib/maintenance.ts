import { appendFile, mkdir, open, readFile } from "node:fs/promises";
import path from "node:path";

const folder = () => path.join(process.cwd(), "storage", "maintenance");

export async function recordFailure(message: string) {
  try {
    await mkdir(folder(), { recursive: true });
    await appendFile(path.join(folder(), "failures.jsonl"), JSON.stringify({ at: new Date().toISOString(), message }) + "\n");
  } catch { /* Reporting must not interrupt the original response. */ }
}

export async function maintenanceStatus() {
  async function status(name: string) {
    try { return JSON.parse(await readFile(path.join(folder(), name + ".json"), "utf8")); }
    catch { return null; }
  }
  let failures: { at: string; message: string }[] = [];
  try {
    const file = await open(path.join(folder(), "failures.jsonl"), "r");
    try {
      const size = (await file.stat()).size;
      const buffer = Buffer.alloc(Math.min(size, 65536));
      await file.read(buffer, 0, buffer.length, Math.max(0, size - buffer.length));
      failures = buffer.toString("utf8").split("\n").filter(Boolean).slice(-20).flatMap(line => {
        try { return [JSON.parse(line)]; } catch { return []; }
      }).reverse();
    } finally { await file.close(); }
  } catch { /* No failures recorded yet. */ }
  for (const operation of ["backup", "restore"]) {
    const failure = await status(operation + "-failure");
    if (failure) failures.push({ at: failure.at, message: `${operation === "backup" ? "备份" : "恢复演练"}失败 · ${failure.backup}，请检查命令输出后重试` });
  }
  failures.sort((a, b) => b.at.localeCompare(a.at));
  return { backup: await status("backup"), restore: await status("restore"), failures: failures.slice(0, 20) };
}
