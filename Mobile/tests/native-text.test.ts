import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import "./support/native.ts";
import React from "react";
import { create, act } from "react-test-renderer";
const { Text, TextInput } = await import("../src/NativeText.tsx");

async function renderedStyle(element: React.ReactElement) {
  let root!: ReturnType<typeof create>;
  await act(async () => {
    root = create(element);
  });
  return root.root.children[0] as unknown as { props: { style: Record<string, unknown> } };
}

test("text renders in Noto Sans Thai at the file matching its weight, like the web", async () => {
  const cases: Array<[unknown, string]> = [
    [{ fontSize: 14 }, "NotoSansThai_400Regular"],
    [{ fontWeight: "600" }, "NotoSansThai_600SemiBold"],
    [{ fontWeight: "bold" }, "NotoSansThai_700Bold"],
    [[{ fontWeight: "900" }, { fontWeight: "800", color: "red" }], "NotoSansThai_800ExtraBold"],
  ];
  for (const [style, family] of cases) {
    const node = await renderedStyle(React.createElement(Text, { style } as never, "ทดสอบ Test"));
    assert.equal(node.props.style.fontFamily, family);
    // Android would fake-bold a single-weight family; the weight lives in the file.
    assert.equal(node.props.style.fontWeight, undefined);
  }
  const input = await renderedStyle(React.createElement(TextInput, { style: { fontWeight: "700" } } as never));
  assert.equal(input.props.style.fontFamily, "NotoSansThai_700Bold");
});

test("every screen takes Text and TextInput from NativeText, so the font stays locked", () => {
  const files = [
    "App.tsx",
    ...readdirSync(new URL("../src/", import.meta.url), { recursive: true }).map((file) => `src/${String(file).replaceAll("\\", "/")}`),
  ];
  const offenders = files
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith("NativeText.tsx"))
    .filter((file) => {
      const source = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      return [...source.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']react-native["']/g)].some(([, names]) =>
        names.split(",").some((name) => ["Text", "TextInput"].includes(name.trim().split(/\s+as\s+/)[0])),
      );
    });
  assert.deepEqual(offenders, []);
});
