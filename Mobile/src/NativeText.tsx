import React, { forwardRef } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextStyle,
} from "react-native";

// The web renders everything in Noto Sans Thai (Frontend/app/layout.tsx); native screens
// use these Text/TextInput so the app matches it. React Native has no app-wide default
// font, so screens import from here (tests/native-text.test.ts enforces it).
// Each weight is its own font file: the weight is chosen by family name and fontWeight
// is dropped, otherwise Android synthesizes a fake bold on top of the file.
export const noto = {
  "400": "NotoSansThai_400Regular",
  "500": "NotoSansThai_500Medium",
  "600": "NotoSansThai_600SemiBold",
  "700": "NotoSansThai_700Bold",
  "800": "NotoSansThai_800ExtraBold",
  "900": "NotoSansThai_900Black",
} as const;

const DEFAULT_STYLE: TextStyle = { fontFamily: noto["400"] };
const cachedById = new Map<number, TextStyle>();

function resolveNoto(style: unknown): TextStyle {
  const { fontWeight, ...rest } = (StyleSheet.flatten(style as never) ?? {}) as TextStyle;
  const weight = fontWeight === "bold" ? "700" : String(fontWeight ?? "400");
  const fontFamily = noto[weight as keyof typeof noto] ?? noto["400"];
  return { ...rest, fontFamily };
}

function withNoto(style: unknown): TextStyle {
  if (style == null || style === false) return DEFAULT_STYLE;
  if (typeof style === "number") {
    let hit = cachedById.get(style);
    if (!hit) {
      hit = resolveNoto(style);
      cachedById.set(style, hit);
    }
    return hit;
  }
  return resolveNoto(style);
}

export const Text = forwardRef<RNText, React.ComponentProps<typeof RNText>>(
  function Text({ style, ...props }, ref) {
    return <RNText ref={ref} {...props} style={withNoto(style)} />;
  },
);

export const TextInput = forwardRef<
  RNTextInput,
  React.ComponentProps<typeof RNTextInput>
>(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={withNoto(style)} />;
});
