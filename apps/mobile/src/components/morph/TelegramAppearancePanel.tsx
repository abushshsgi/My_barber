import type { IoniconName } from "../../lib/ionicon-types";
import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { appFontRegular, appFontMedium, appFontBold } from "../../theme/app-font";
import {
  MORPH_CHAT_FONT_STEPS,
  type MorphChatFontSize,
  type MorphFontSize,
  type MorphThemeName,
} from "../../theme/morph-appearance";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

const DOODLES: { name: IoniconName; top: number; pct: number; rotate: string }[] = [
  { name: "flower", top: 28, pct: 8, rotate: "-18deg" },
  { name: "airplane", top: 86, pct: 72, rotate: "14deg" },
  { name: "moon", top: 160, pct: 14, rotate: "22deg" },
  { name: "cafe", top: 210, pct: 78, rotate: "-12deg" },
  { name: "musical-notes", top: 280, pct: 42, rotate: "8deg" },
  { name: "heart", top: 48, pct: 48, rotate: "-8deg" },
  { name: "star", top: 320, pct: 18, rotate: "16deg" },
];

export function TelegramAppearancePanel({ bottomInset }: { bottomInset: number }) {
  const { t } = useTranslation();
  const {
    colors: pal,
    fs,
    chatFs,
    theme,
    fontSize,
    chatFontSize,
    setTheme,
    setFontSize,
    setChatFontSize,
  } = useMorphAppearance();

  const wallpaper = pal.theme === "dark" ? "#121820" : "#C5D0C2";
  const inBubble = pal.theme === "dark" ? "#1E2A36" : "#FFFFFF";
  const outBubble = pal.theme === "dark" ? "#6B5CE7" : "#6A67D6";
  const time = "12:04";

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { backgroundColor: wallpaper }]}>
        {DOODLES.map((d) => (
          <Ionicons
            key={`${d.name}-${d.top}`}
            name={d.name}
            size={28}
            color={pal.theme === "dark" ? "rgba(255,255,255,0.07)" : "rgba(40,50,40,0.10)"}
            style={[
              styles.doodle,
              { top: d.top, left: `${d.pct}%` as `${number}%`, transform: [{ rotate: d.rotate }] },
            ]}
          />
        ))}

        <Bubble
          side="in"
          bg={inBubble}
          fg={pal.fg}
          muted={pal.muted}
          time={time}
          size={chatFs(15)}
          line={chatFs(21)}
          text={t("chat.settings.chatFontPreviewAi")}
        />
        <Bubble
          side="out"
          bg={outBubble}
          fg="#FFFFFF"
          muted="rgba(255,255,255,0.72)"
          time={time}
          size={chatFs(15)}
          line={chatFs(21)}
          text={t("chat.settings.chatFontPreviewUser")}
          ticks
        />
        <Bubble
          side="in"
          bg={inBubble}
          fg={pal.fg}
          muted={pal.muted}
          time={time}
          size={chatFs(15)}
          line={chatFs(21)}
          text={t("chat.settings.fontPreview")}
        />
      </View>

      <View
        style={[
          styles.dock,
          { backgroundColor: pal.bg, borderTopColor: pal.line, paddingBottom: bottomInset },
        ]}
      >
        <Text style={[styles.dockLabel, { color: pal.muted, fontSize: fs(12) }]}>
          {t("chat.settings.theme")}
        </Text>
        <View style={styles.choiceRow}>
          {(["light", "dark"] as MorphThemeName[]).map((item) => {
            const on = theme === item;
            return (
              <Pressable
                key={item}
                onPress={() => setTheme(item)}
                style={[
                  styles.choice,
                  {
                    backgroundColor: on ? pal.fg : pal.cardStrong,
                    borderColor: on ? pal.fg : pal.line,
                  },
                ]}
              >
                <Ionicons
                  name={item === "dark" ? "moon" : "sunny"}
                  size={16}
                  color={on ? pal.bg : pal.fg}
                />
                <Text style={[styles.segText, { color: on ? pal.bg : pal.fg, fontSize: fs(13) }]}>
                  {item === "dark" ? t("chat.settings.themeDark") : t("chat.settings.themeLight")}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.dockLabel, { color: pal.muted, fontSize: fs(12) }]}>
          {t("chat.settings.uiFontSize")}
        </Text>
        <View style={[styles.seg, { backgroundColor: pal.cardStrong }]}>
          {(["s", "m", "l"] as MorphFontSize[]).map((item) => {
            const on = fontSize === item;
            const label =
              item === "s"
                ? t("chat.settings.fontSmall")
                : item === "m"
                  ? t("chat.settings.fontMedium")
                  : t("chat.settings.fontLarge");
            return (
              <Pressable
                key={item}
                onPress={() => setFontSize(item)}
                style={[styles.segBtn, on && { backgroundColor: pal.fg }]}
              >
                <Text style={[styles.segText, { color: on ? pal.bg : pal.muted, fontSize: fs(13) }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sliderCaption, { color: pal.muted, fontSize: fs(12) }]}>
          {t("chat.settings.chatFontHint")}
        </Text>
        <ChatSizeSlider value={chatFontSize} onChange={setChatFontSize} />
      </View>
    </View>
  );
}

function Bubble({
  side,
  bg,
  fg,
  muted,
  time,
  size,
  line,
  text,
  ticks,
}: {
  side: "in" | "out";
  bg: string;
  fg: string;
  muted: string;
  time: string;
  size: number;
  line: number;
  text: string;
  ticks?: boolean;
}) {
  const outgoing = side === "out";
  return (
    <View style={[styles.bubbleWrap, outgoing ? styles.bubbleRight : styles.bubbleLeft]}>
      <View
        style={[
          styles.bubble,
          { backgroundColor: bg },
          outgoing ? styles.bubbleOut : styles.bubbleIn,
        ]}
      >
        <Text style={{ ...appFontRegular, color: fg, fontSize: size, lineHeight: line }}>{text}</Text>
        <View style={styles.meta}>
          <Text style={[styles.time, { color: muted, fontSize: Math.max(10, size - 5) }]}>{time}</Text>
          {ticks ? (
            <AppIcon name="checkDone" size={Math.max(12, size - 3)} color="#9BE4FF" strokeVariant="ui" />
          ) : null}
        </View>
      </View>
    </View>
  );
}

function ChatSizeSlider({
  value,
  onChange,
}: {
  value: MorphChatFontSize;
  onChange: (size: MorphChatFontSize) => void;
}) {
  const { colors: pal } = useMorphAppearance();
  const [w, setW] = useState(0);
  const steps = MORPH_CHAT_FONT_STEPS;
  const idx = Math.max(0, steps.indexOf(value));
  const thumb = 26;
  const left = useMemo(() => {
    if (w <= thumb) return 0;
    return (idx / (steps.length - 1)) * (w - thumb);
  }, [idx, steps.length, w, thumb]);

  const pick = (x: number) => {
    if (w <= 0) return;
    const i = Math.round((x / w) * (steps.length - 1));
    onChange(steps[Math.max(0, Math.min(steps.length - 1, i))]!);
  };

  return (
    <View style={styles.sliderRow}>
      <Text style={[styles.aSmall, { color: pal.fg }]}>A</Text>
      <View
        style={styles.sliderHit}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      >
        <View style={[styles.track, { backgroundColor: pal.track }]} />
        <View style={styles.notches}>
          {steps.map((step, i) => (
            <View
              key={step}
              style={[
                styles.notch,
                {
                  backgroundColor: pal.muted,
                  opacity: i === 0 || i === steps.length - 1 ? 0 : 1,
                },
              ]}
            />
          ))}
        </View>
        <View
          style={[
            styles.thumb,
            {
              left,
              backgroundColor: pal.cardStrong,
              borderColor: pal.line,
            },
          ]}
        />
      </View>
      <Text style={[styles.aBig, { color: pal.fg }]}>A</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  stage: {
    flex: 1,
    paddingHorizontal: scale(12),
    paddingTop: verticalScale(18),
    gap: moderateScale(10),
    overflow: "hidden",
  },
  doodle: { position: "absolute" },
  bubbleWrap: { maxWidth: "82%" },
  bubbleLeft: { alignSelf: "flex-start" },
  bubbleRight: { alignSelf: "flex-end" },
  bubble: {
    paddingHorizontal: scale(12),
    paddingTop: verticalScale(8),
    paddingBottom: verticalScale(6),
  },
  bubbleIn: {
    borderRadius: moderateScale(16),
    borderBottomLeftRadius: moderateScale(4),
  },
  bubbleOut: {
    borderRadius: moderateScale(16),
    borderBottomRightRadius: moderateScale(4),
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: moderateScale(4),
    marginTop: verticalScale(4),
  },
  time: { ...appFontMedium, },
  dock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(16),
    gap: moderateScale(8),
  },
  dockLabel: { ...appFontBold, letterSpacing: 0.2 },
  choiceRow: { flexDirection: "row", gap: moderateScale(8), marginBottom: verticalScale(6) },
  choice: {
    flex: 1,
    minHeight: verticalScale(44),
    borderRadius: moderateScale(14),
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: moderateScale(8),
  },
  seg: {
    flexDirection: "row",
    borderRadius: moderateScale(14),
    padding: moderateScale(4),
    gap: moderateScale(4),
  },
  segBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: verticalScale(10),
    borderRadius: moderateScale(11),
  },
  segText: { ...appFontBold, },
  sliderCaption: { ...appFontRegular, marginTop: verticalScale(2) },
  sliderRow: { flexDirection: "row", alignItems: "center", gap: moderateScale(10), marginBottom: verticalScale(4) },
  aSmall: { ...appFontBold, fontSize: fontSize(13), width: scale(16), textAlign: "center" },
  aBig: { ...appFontBold, fontSize: fontSize(22), width: scale(20), textAlign: "center" },
  sliderHit: { flex: 1, height: verticalScale(44), justifyContent: "center" },
  track: { height: verticalScale(3), borderRadius: moderateScale(2) },
  notches: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: scale(12),
  },
  notch: { width: scale(2), height: verticalScale(10), borderRadius: 1 },
  thumb: {
    position: "absolute",
    width: scale(26),
    height: scale(26),
    borderRadius: moderateScale(13),
    borderWidth: StyleSheet.hairlineWidth,
    top: verticalScale(9),
  },
});
