import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, View } from "react-native";
import { NativeIcon } from "./NativeDesign.tsx";
import { design } from "./design.ts";
import type { NativeTab } from "./navigation.ts";

const destinations = [
  ["home", "หน้าหลัก", "home"],
  ["new", "ทั้งหมด", "book"],
  ["community", "คอมมูนิตี้", "community"],
  ["search", "ค้นหา", "search"],
  ["categories", "หมวดหมู่", "list"],
  ["library", "ของฉัน", "bookmark"],
] as const;

// Floating pill with a sliding, stretch-then-settle highlight (Instagram-style).
// Built on React Native's Animated (native driver) and PanResponder: no Reanimated or
// Gesture Handler dependency, so no native rebuild. Tap or drag along the bar.
const BAR_HEIGHT = 64;
const SIDE_PADDING = 6;
const INDICATOR_HEIGHT = 50;
const INACTIVE = design.muted;
const DRAG_SLOP = 8;

export function NativeBottomNavigation({
  tab,
  onSelect,
}: {
  tab: NativeTab;
  onSelect(tab: NativeTab): void;
}) {
  const [barWidth, setBarWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const stretch = useRef(new Animated.Value(1)).current;
  const placed = useRef(false);
  const index = destinations.findIndex(([destination]) => destination === tab);
  const tabWidth = Math.max(0, barWidth - SIDE_PADDING * 2) / destinations.length;
  const indicatorWidth = Math.min(54, Math.max(32, tabWidth - 8));

  // The responder is created once; it reads the latest layout and callbacks from here.
  const live = useRef({ index, tabWidth, onSelect });
  live.current = { index, tabWidth, onSelect };
  const drag = useRef({ start: 0, position: 0 });
  const pan = useRef(
    PanResponder.create({
      // Claim only a clear horizontal drag; taps stay with the tab buttons and
      // vertical moves stay with the page.
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > DRAG_SLOP && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: () => {
        x.stopAnimation((value) => {
          drag.current = { start: value, position: value };
        });
      },
      onPanResponderMove: (_, { dx }) => {
        const { tabWidth: width } = live.current;
        const end = width * (destinations.length - 1);
        const position = Math.min(end, Math.max(0, drag.current.start + dx));
        drag.current.position = position;
        x.setValue(position);
      },
      onPanResponderRelease: () => settle(),
      onPanResponderTerminate: () => settle(),
    }),
  ).current;
  function settle() {
    const { index: current, tabWidth: width, onSelect: select } = live.current;
    if (width <= 0) return;
    const target = Math.round(drag.current.position / width);
    // A new tab hands the spring to the index effect below; the same tab springs back.
    if (target !== current) select(destinations[target][0]);
    else Animated.spring(x, { toValue: current * width, damping: 22, stiffness: 240, mass: 0.8, useNativeDriver: true }).start();
  }

  useEffect(() => {
    if (tabWidth <= 0 || index < 0) return;
    const target = index * tabWidth;
    if (!placed.current) {
      // First layout: place the highlight without animating in from the left edge.
      placed.current = true;
      x.setValue(target);
      return;
    }
    Animated.parallel([
      Animated.spring(x, { toValue: target, damping: 22, stiffness: 240, mass: 0.8, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.25, duration: 105, useNativeDriver: true }),
        Animated.spring(stretch, { toValue: 1, damping: 17, stiffness: 235, mass: 0.8, useNativeDriver: true }),
      ]),
    ]).start();
  }, [index, tabWidth, x, stretch]);

  return (
    <View pointerEvents="box-none" style={styles.root}>
      <View
        {...pan.panHandlers}
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
        style={styles.bar}
      >
        {tabWidth > 0 && index >= 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                left: SIDE_PADDING + (tabWidth - indicatorWidth) / 2,
                width: indicatorWidth,
                transform: [{ translateX: x }, { scaleX: stretch }],
              },
            ]}
          />
        )}
        {destinations.map(([destination, label, icon]) => (
          <Pressable
            key={destination}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === destination }}
            accessibilityLabel={label}
            onPress={() => onSelect(destination)}
            style={styles.tab}
          >
            <NativeIcon
              name={icon}
              size={24}
              color={tab === destination ? design.foreground : INACTIVE}
            />
          </Pressable>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  root: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 12,
    backgroundColor: "transparent",
  },
  bar: {
    width: "100%",
    maxWidth: 420,
    height: BAR_HEIGHT,
    paddingHorizontal: SIDE_PADDING,
    borderRadius: 34,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(21, 21, 24, 0.85)",
    borderColor: design.border,
    borderWidth: 1,
    elevation: 9,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  indicator: {
    position: "absolute",
    top: (BAR_HEIGHT - INDICATOR_HEIGHT) / 2 - 1,
    height: INDICATOR_HEIGHT,
    borderRadius: INDICATOR_HEIGHT / 2,
    backgroundColor: design.tint,
    borderWidth: 1,
    borderColor: design.border,
  },
  tab: {
    flex: 1,
    height: BAR_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1,
  },
});
