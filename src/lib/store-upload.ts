import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { link, rename, unlink, writeFile } from "node:fs/promises";

/** Publish a complete file atomically and repair a damaged previous copy on retry. */
export async function storeUpload(filePath: string, bytes: Buffer): Promise<boolean> {
  const temporary = `${filePath}.${randomUUID()}.part`;
  try {
    await writeFile(temporary, bytes, { flag: "wx" });
    try {
      await link(temporary, filePath);
      return false;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const digest = createHash("sha256");
      for await (const chunk of createReadStream(filePath)) digest.update(chunk);
      if (digest.digest("hex") === createHash("sha256").update(bytes).digest("hex")) return true;
      await rename(temporary, filePath);
      return false;
    }
  } finally {
    await unlink(temporary).catch(() => undefined);
  }
}
