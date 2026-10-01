import { rmSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const generatedBuild = resolve(root, ".next");
if (relative(root, generatedBuild) !== ".next") {
  throw new Error("Unexpected build directory");
}
rmSync(generatedBuild, { recursive: true, force: true });
