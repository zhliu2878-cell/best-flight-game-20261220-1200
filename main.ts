// Hand-in program: copy the game and its screenshots to the output
// directory and write the dossier the judge reads.
import {
  cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync,
  chmodSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const botDir = process.env.MAKEFUN_BOT_DIR || repoDir;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function clearDirectory(dir: string): void {
  // Empty the directory's contents, never the directory itself:
  // the grader owns /output and removing it would fail.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function makeWorldReadable(dir: string): void {
  // Outputs are collected as another user, so every file and folder
  // we leave behind must be readable by everyone.
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeWorldReadable(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

function copyTree(name: string): void {
  const source = join(botDir, name);
  if (!existsSync(source) || !statSync(source).isDirectory()) {
    throw new Error(`missing ${name}/ beside main.ts`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

clearDirectory(outputDir);
copyTree("game");
copyTree("screenshots");

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
makeWorldReadable(outputDir);
const screenshotCount = readdirSync(join(outputDir, "screenshots")).length;
console.log(
  `Aurora Rescue handed in: ${dossier.byteLength} dossier bytes, `
  + `${screenshotCount} screenshots`,
);
