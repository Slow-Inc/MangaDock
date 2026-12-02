import test from "node:test";
import assert from "node:assert/strict";
import { stageLabel } from "../src/translation-stages.ts";
import { stripMarkdown } from "../src/markdown-text.ts";

test("stageLabel maps MIT pipeline stages to ordered 5-step Thai labels", () => {
  assert.deepEqual(stageLabel("started"), { text: "ตรวจหาข้อความ", step: 1, total: 5 });
  assert.deepEqual(stageLabel("detection"), { text: "ตรวจหาข้อความ", step: 1, total: 5 });
  assert.deepEqual(stageLabel("ocr"), { text: "อ่านข้อความ", step: 2, total: 5 });
  assert.deepEqual(stageLabel("textline_merge"), { text: "อ่านข้อความ", step: 2, total: 5 });
  assert.deepEqual(stageLabel("translating"), { text: "แปลด้วย AI", step: 3, total: 5 });
  assert.deepEqual(stageLabel("mask-generation"), { text: "ลบข้อความเดิม", step: 4, total: 5 });
  assert.deepEqual(stageLabel("inpainting"), { text: "ลบข้อความเดิม", step: 4, total: 5 });
  assert.deepEqual(stageLabel("rendering"), { text: "วาดข้อความแปล", step: 5, total: 5 });
  assert.equal(stageLabel("after-translating"), null);
  assert.equal(stageLabel(undefined), null);
});

test("stripMarkdown cleans MangaDex links, headings, bold/italic and dividers", () => {
  const input = "### Synopsis\n**Hero** meets [Ally](https://example.com) in _Tokyo_.\n---\nMore `notes`.";
  assert.equal(stripMarkdown(input), "Synopsis\nHero meets Ally in Tokyo.\n\nMore notes.");
  assert.equal(stripMarkdown(""), "");
  assert.equal(stripMarkdown(null), "");
});
