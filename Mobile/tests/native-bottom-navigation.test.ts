import test from "node:test";
import assert from "node:assert/strict";
import "./support/native.ts";
import React from "react";
import type { NativeTab } from "../src/navigation.ts";
import { create, act } from "react-test-renderer";
const { NativeBottomNavigation } = await import(
  "../src/NativeBottomNavigation.tsx"
);

test("floating navbar keeps every destination as an accessible icon tab", async () => {
  const selected: string[] = [];
  let root!: ReturnType<typeof create>;
  await act(async () => {
    root = create(
      React.createElement(NativeBottomNavigation, {
        tab: "community",
        onSelect: (tab: string) => selected.push(tab),
      }),
    );
  });
  const tabs = root.root.findAll((node) => node.props.accessibilityRole === "tab" && String(node.type) === "Pressable");
  assert.deepEqual(
    tabs.map((node) => node.props.accessibilityLabel),
    ["หน้าหลัก", "ทั้งหมด", "คอมมูนิตี้", "ค้นหา", "หมวดหมู่", "ของฉัน"],
  );
  assert.deepEqual(
    tabs.map((node) => node.props.accessibilityState.selected),
    [false, false, true, false, false, false],
  );
  // Icons only: labels are for screen readers, not drawn under the icons.
  assert.equal(root.root.findAllByType("Text" as never).length, 0);
  await act(async () => tabs[3].props.onPress());
  assert.deepEqual(selected, ["search"]);
});

async function mounted(tab: NativeTab, selected: string[]) {
  // Behaves like NativeReadingView.selectTab: every selection becomes the new tab.
  let root!: ReturnType<typeof create>;
  const element = (current: NativeTab): React.ReactElement =>
    React.createElement(NativeBottomNavigation, {
      tab: current,
      onSelect: (next: NativeTab) => {
        selected.push(next);
        root.update(element(next));
      },
    });
  await act(async () => {
    root = create(element(tab));
  });
  // 612px bar - 2*6px padding = 100px per tab across six tabs.
  const bar = root.root.find((node) => typeof node.props.onPanResponderMove === "function");
  await act(async () => bar.props.onLayout({ nativeEvent: { layout: { width: 612 } } }));
  const drag = async (dx: number) => {
    const gesture = { dx, dy: 0 };
    assert.equal(bar.props.onMoveShouldSetPanResponderCapture({}, gesture), true);
    await act(async () => {
      bar.props.onPanResponderGrant({}, gesture);
      bar.props.onPanResponderMove({}, gesture);
      bar.props.onPanResponderRelease({}, gesture);
    });
  };
  return { bar, drag };
}

test("dragging along the navbar selects the tab under the finger once, on release", async () => {
  const selected: string[] = [];
  const { bar, drag } = await mounted("home", selected);
  // A tap's few pixels of jitter stays a tap; vertical moves belong to the page.
  assert.equal(bar.props.onMoveShouldSetPanResponderCapture({}, { dx: 5, dy: 0 }), false);
  assert.equal(bar.props.onMoveShouldSetPanResponderCapture({}, { dx: 12, dy: 40 }), false);
  await drag(310);
  assert.deepEqual(selected, ["search"]);
});

test("a drag past the last tab clamps, and a drag back onto the current tab selects nothing", async () => {
  const selected: string[] = [];
  const { drag } = await mounted("home", selected);
  await drag(5000);
  assert.deepEqual(selected, ["library"]);
  await drag(40);
  assert.deepEqual(selected, ["library"]);
});
