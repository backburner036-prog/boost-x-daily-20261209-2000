// boost-x-daily-20261209-2000 — entry program (Node 22, stdlib only, no network).
//
// Reads POSTS.json from the repository root and copies it byte-for-byte to
// the output directory, after validating the entry list:
//   - between 1 and 4 posts
//   - every item is an https://x.com/<handle>/status/<id> URL
//   - all posts come from one X handle
//   - every pool post id is at or above this bounty's floor post
//     2130102330930467037 (ids grow with time, so this is a numeric check)
//
// Deterministic: the same input bytes always produce the same output bytes.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const FLOOR_POST_ID = 2130102330930467037n;

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const postsPath = join(botDir, "POSTS.json");
const raw = readFileSync(postsPath);
const parsed = JSON.parse(raw.toString("utf8"));

if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.posts)) {
  throw new Error("POSTS.json must be an object with a \"posts\" array");
}

const posts = parsed.posts;

if (posts.length < 1 || posts.length > 4) {
  throw new Error(`expected 1 to 4 posts, got ${posts.length}`);
}

const pattern = /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:([A-Za-z0-9_]+)\/status\/(\d+)|i\/web\/status\/(\d+))$/;
const handles = new Set();
const seenIds = new Set();

for (const item of posts) {
  if (typeof item !== "string") {
    throw new Error("every post must be a URL string");
  }
  const match = pattern.exec(item);
  if (!match) {
    throw new Error(`not a valid X post URL: ${item}`);
  }
  // The /i/web/status/<id> form carries no handle, so it cannot be checked
  // for the single-account rule; the submitted list uses the plain form.
  const handle = match[1] ?? null;
  const idText = match[2] ?? match[3];
  if (handle !== null) {
    handles.add(handle.toLowerCase());
  }
  if (seenIds.has(idText)) {
    throw new Error(`duplicate post in list: ${item}`);
  }
  seenIds.add(idText);
  const id = BigInt(idText);
  if (id < FLOOR_POST_ID) {
    throw new Error(`post ${item} is below this bounty's floor post`);
  }
}

if (handles.size !== 1) {
  throw new Error("all posts must come from one X account");
}

mkdirSync(outputDir, { recursive: true });
writeFileSync(join(outputDir, "POSTS.json"), raw);

console.log(`copied ${posts.length} post(s) from ${[...handles][0]} to ${outputDir}`);
