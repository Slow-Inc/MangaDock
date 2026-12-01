import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { design } from "../src/design.ts";

const SRC_DIR = new URL("../src", import.meta.url);
const FORBIDDEN_PURPLE = /#(6366f1|4f46e5|818cf8|a5b4fc|7c3aed|8b5cf6|a855f7)/i;

test("design tokens match the Strata dark palette from DESIGN.md", () => {
  assert.equal(design.background, "#0b0b0d");
  assert.equal(design.surface, "#151518");
  assert.equal(design.foreground, "#f1f1f3");
  assert.equal(design.primary, "#5aa2ff");
  assert.equal(design.success, "#4cc380");
  assert.equal(design.error, "#ff6b6b");
  assert.equal(design.amber, "#fbbf24");
});

test("no purple hex colors remain anywhere in Mobile/src", () => {
  const files = readdirSync(SRC_DIR).filter((name) => /\.(ts|tsx)$/.test(name));
  const offenders: string[] = [];
  for (const name of files) {
    const content = readFileSync(join(SRC_DIR.pathname.replace(/^\/([A-Za-z]:)/, "$1"), name), "utf8");
    const match = content.match(FORBIDDEN_PURPLE);
    if (match) offenders.push(`${name}: ${match[0]}`);
  }
  assert.deepEqual(offenders, []);
});
