import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { storeUpload } from "./store-upload";

let directory: string;
beforeEach(async () => { directory = await mkdtemp(path.join(tmpdir(), "upload-store-")); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

test("concurrent retries publish one complete file and remove temporary files", async () => {
  const target = path.join(directory, "fixture.png");
  const bytes = Buffer.from("uploaded fixture content");
  const results = await Promise.all([storeUpload(target, bytes), storeUpload(target, bytes)]);
  expect(results.sort()).toEqual([false, true]);
  expect(await readFile(target)).toEqual(bytes);
  expect(await readdir(directory)).toEqual(["fixture.png"]);
});

test("retry repairs an incomplete previous file before reporting success", async () => {
  const target = path.join(directory, "fixture.png");
  await writeFile(target, "incomplete");
  const bytes = Buffer.from("complete uploaded fixture");
  expect(await storeUpload(target, bytes)).toBe(false);
  expect(await readFile(target)).toEqual(bytes);
  expect(await storeUpload(target, bytes)).toBe(true);
});
