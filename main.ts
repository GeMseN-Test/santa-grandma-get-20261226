// Santa GPS + Grandma, named for the Get board on 26 December 2026.
//
// JURAGAN ordered both sponsors named after a hard warning that Santa
// opened before this Get edition's window, so the house may not count
// it. The program itself is simple: validate BOUNTY.json names exactly
// those two make.fun bounty URLs, then copy it into the grader output
// folder. The output folder is the grader's property: create it when
// absent, chmod only the copied file to 0644, never touch the folder.
import { chmod, copyFile, mkdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED = [
  "https://make.fun/bounty/u-gemsen-one-line-from-santa-s-gps-after-the-ninth-75b1715b",
  "https://make.fun/bounty/u-gemsen-one-image-grandma-is-the-only-human-in-the-02f26e9f",
];

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function findDeclaration(): Promise<string> {
  const here = dirname(fileURLToPath(import.meta.url));
  const places = [join(here, "BOUNTY.json")];
  if (process.env.MAKEFUN_BOT_DIR) {
    places.push(join(resolve(process.env.MAKEFUN_BOT_DIR), "BOUNTY.json"));
  }
  places.push(join(process.cwd(), "BOUNTY.json"));
  for (const place of places) {
    if (await exists(place)) return place;
  }
  throw new Error("BOUNTY.json missing beside main.ts, in bot dir, and in cwd");
}

function parseDeclaration(raw: string): string[] {
  const data: unknown = JSON.parse(raw);
  if (typeof data !== "object" || data === null) {
    throw new Error("BOUNTY.json must be a JSON object");
  }
  const bounties = (data as { bounties?: unknown }).bounties;
  if (!Array.isArray(bounties) || bounties.some((b) => typeof b !== "string")) {
    throw new Error("BOUNTY.json needs a bounties array of URL strings");
  }
  return bounties as string[];
}

function assertExpected(bounties: string[]): void {
  if (bounties.length !== EXPECTED.length) {
    throw new Error("expected " + EXPECTED.length + " bounties, saw " + bounties.length);
  }
  if (new Set(bounties).size !== bounties.length) {
    throw new Error("duplicate bounty URL in declaration");
  }
  // Order is part of the declaration: Santa first, Grandma second, so a
  // silently swapped file is caught instead of delivered as-is.
  for (let i = 0; i < EXPECTED.length; i++) {
    if (bounties[i] !== EXPECTED[i]) {
      throw new Error("bounty order mismatch at index " + i + ": " + bounties[i]);
    }
  }
  for (const url of EXPECTED) {
    if (!bounties.includes(url)) throw new Error("missing named bounty: " + url);
  }
  for (const b of bounties) {
    const u = new URL(b);
    if (u.origin !== "https://make.fun" || !u.pathname.startsWith("/bounty/")) {
      throw new Error("not a make.fun bounty URL: " + b);
    }
  }
}

async function main(): Promise<void> {
  const source = await findDeclaration();
  assertExpected(parseDeclaration(await readFile(source, "utf8")));

  const outDir = process.env.MAKEFUN_OUTPUT_DIR;
  if (!outDir) throw new Error("MAKEFUN_OUTPUT_DIR is not set");
  await mkdir(outDir, { recursive: true });

  const target = join(outDir, "BOUNTY.json");
  if (resolve(target) === resolve(source)) {
    throw new Error("refusing to overwrite the source BOUNTY.json");
  }
  await copyFile(source, target);
  await chmod(target, 0o644);

  const delivered = parseDeclaration(await readFile(target, "utf8"));
  assertExpected(delivered);
  console.log("santa-grandma-get: delivered " + target + " naming " + EXPECTED.join(", "));
}

main().catch((err: Error) => {
  console.error("santa-grandma-get failed: " + err.message);
  process.exit(1);
});
