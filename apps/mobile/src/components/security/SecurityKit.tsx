import { forwardRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import type { AppIconName } from "../../lib/app-icons";
import { useMorphAppearance } from "../../lib/MorphAppearanceContext";
import { useShellTheme } from "../../lib/useShellTheme";
import { INTER_FONT } from "../../theme/app-font";
import {
  SETTINGS_GROUP_BORDER,
  SETTINGS_GROUP_DIVIDER,
  SETTINGS_SCREEN_BG,
} from "../../theme/settings-premium";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";
import { AppIcon } from "../ui/AppIcon";
import { AppText } from "../ui/AppText";
import { NavChevron } from "../ui/NavChevron";
import { PremiumBottomSheet } from "../ui/PremiumBottomSheet";
import { PressableFeedback } from "../ui/PressableFeedback";

const SUCCESS = { light: "#15803D", dark: "#4ADE80" } as const;

export function useSecurityTheme() {
  const pal = useShellTheme();
  const theme = useMorphAppearance().colors.theme;
  return {
    pal,
    bg: SETTINGS_SCREEN_BG[theme],
    border: SETTINGS_GROUP_BORDER[theme],
    divider: SETTINGS_GROUP_DIVIDER[theme],
    success: SUCCESS[theme],
    destructive: pal.destructive,
  };
}

export function SecurityIntro({ children }: { children: string }) {
  return (
    <AppText variant="secondary" colorRole="secondary" style={styles.intro}>
      {children}
    </AppText>
  );
}

export function SecuritySectionLabel({ children }: { children: string }) {
  return (
    <AppText
      variant="sectionLabel"
      colorRole="secondary"
      style={styles.sectionLabel}
      accessibilityRole="header"
    >
      {children}
    </AppText>
  );
}

export function SecurityGroup({ children }: { children: ReactNode }) {
  const t = useSecurityTheme();
  return (
    <View style={[styles.group, { borderColor: t.border, backgroundColor: t.bg }]}>{children}</View>
  );
}

export function SecurityDivider() {
  const t = useSecurityTheme();
  return <View style={[styles.divider, { backgroundColor: t.divider }]} />;
}

type RowProps = {
  icon: AppIconName;
  title: string;
  description?: string | null;
  meta?: ReactNode;
  onPress?: () => void;
  trailing?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

export function SecurityRow({
  icon,
  title,
  description,
  meta,
  onPress,
  trailing,
  accessibilityLabel,
  accessibilityHint,
}: RowProps) {
  const t = useSecurityTheme();
  const body = (
    <View style={styles.row}>
      <View style={[styles.iconTile, { backgroundColor: t.pal.iconTile }]}>
        <AppIcon name={icon} size="settings" color={t.pal.fg} strokeVariant="ui" />
      </View>
      <View style={styles.rowText}>
        <AppText variant="rowLabel" colorRole="primary" numberOfLines={1}>
          {title}
        </AppText>
        {description ? (
          <AppText variant="metadata" colorRole="secondary" style={styles.rowDesc} numberOfLines={2}>
            {description}
          </AppText>
        ) : null}
        {meta}
      </View>
      {trailing ?? (onPress ? <NavChevron color={t.pal.muted} /> : null)}
    </View>
  );
  if (!onPress) return body;
  return (
    <PressableFeedback
      onPress={onPress}
      pressedScale={1}
      pressedOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
    >
      {body}
    </PressableFeedback>
  );
}

type FieldProps = Omit<TextInputProps, "secureTextEntry" | "style"> & {
  label: string;
  error?: string | null;
};

export const PasswordField = forwardRef<TextInput, FieldProps>(function PasswordField(
  { label, error, ...input },
  ref,
) {
  const t = useSecurityTheme();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const borderColor = error ? t.destructive : focused ? t.pal.fg : t.border;
  return (
    <View style={styles.field}>
      <AppText variant="caption" colorRole="primary" style={styles.fieldLabel}>
        {label}
      </AppText>
      <View style={[styles.inputWrap, { borderColor, backgroundColor: t.bg }]}>
        <TextInput
          ref={ref}
          {...input}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          placeholderTextColor={t.pal.muted}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, { color: t.pal.fg }]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          hitSlop={10}
          style={styles.eye}
          accessibilityRole="button"
          accessibilityLabel={visible ? "Parolni yashirish" : "Parolni ko'rsatish"}
        >
          <AppIcon name={visible ? "eyeOff" : "eye"} size="button" color={t.pal.muted} />
        </Pressable>
      </View>
      {error ? (
        <AppText
          variant="metadata"
          style={[styles.fieldError, { color: t.destructive }]}
          accessibilityLiveRegion="polite"
        >
          {error}
        </AppText>
      ) : null}
    </View>
  );
});

type ButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  tone?: "primary" | "destructive" | "destructiveSoft" | "secondary";
};

export function SecurityButton({
  label,
  onPress,
  loading,
  disabled,
  tone = "primary",
}: ButtonProps) {
  const t = useSecurityTheme();
  const inactive = Boolean(disabled || loading);
  const bg =
    tone === "primary"
      ? t.pal.fg
      : tone === "destructive"
        ? t.destructive
        : "transparent";
  const fg =
    tone === "primary"
      ? t.pal.onAccent
      : tone === "destructive"
        ? "#FFFFFF"
        : tone === "destructiveSoft"
          ? t.destructive
          : t.pal.fg;
  const borderColor =
    tone === "destructiveSoft" ? t.border : tone === "secondary" ? t.border : bg;
  return (
    <View style={{ opacity: disabled && !loading ? 0.4 : 1 }}>
      <PressableFeedback
        onPress={onPress}
        disabled={inactive}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
        style={[styles.button, { backgroundColor: bg, borderColor }]}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <AppText variant="button" style={{ color: fg }}>
            {label}
          </AppText>
        )}
      </PressableFeedback>
    </View>
  );
}

export function SecurityNotice({
  tone,
  children,
}: {
  tone: "success" | "error" | "info";
  children: string;
}) {
  const t = useSecurityTheme();
  const color = tone === "success" ? t.success : tone === "error" ? t.destructive : t.pal.muted;
  const icon: AppIconName = tone === "success" ? "check" : tone === "error" ? "alert" : "info";
  return (
    <View
      style={[styles.notice, { borderColor: t.border }]}
      accessibilityLiveRegion="polite"
      accessibilityRole={tone === "error" ? "alert" : "text"}
    >
      <AppIcon name={icon} size="button" color={color} />
      <AppText variant="metadata" style={[styles.noticeText, { color: tone === "info" ? t.pal.muted : color }]}>
        {children}
      </AppText>
    </View>
  );
}

export function SecuritySheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useSecurityTheme();
  return (
    <PremiumBottomSheet
      visible={visible}
      onClose={onClose}
      backgroundColor={t.bg}
      borderColor={t.border}
      handleColor={t.divider}
    >
      <View style={styles.sheetBody}>{children}</View>
    </PremiumBottomSheet>
  );
}

export function SheetTitle({ title, description }: { title: string; description?: string }) {
  return (
    <View style={styles.sheetHead}>
      <AppText variant="subheading" colorRole="primary" accessibilityRole="header">
        {title}
      </AppText>
      {description ? (
        <AppText variant="secondary" colorRole="secondary" style={styles.sheetDesc}>
          {description}
        </AppText>
      ) : null}
    </View>
  );
}

export function SheetAction({
  icon,
  label,
  onPress,
  destructive,
}: {
  icon: AppIconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
}) {
  const t = useSecurityTheme();
  const color = destructive ? t.destructive : t.pal.fg;
  return (
    <PressableFeedback
      onPress={onPress}
      pressedScale={1}
      pressedOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.sheetAction}
    >
      <AppIcon name={icon} size="settings" color={color} />
      <AppText variant="bodyMedium" style={{ color }}>
        {label}
      </AppText>
    </PressableFeedback>
  );
}

export function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const t = useSecurityTheme();
  return (
    <View
      style={[
        styles.detailRow,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider },
      ]}
    >
      <AppText variant="secondary" colorRole="secondary" style={styles.detailLabel}>
        {label}
      </AppText>
      <AppText variant="secondary" colorRole="primary" style={styles.detailValue} selectable>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    textAlign: "center",
    paddingHorizontal: scale(24),
    marginTop: verticalScale(2),
    marginBottom: verticalScale(20),
  },
  sectionLabel: {
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginLeft: scale(4),
    marginBottom: verticalScale(8),
    marginTop: verticalScale(4),
  },
  group: {
    borderWidth: 1,
    borderRadius: moderateScale(16),
    overflow: "hidden",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: scale(16) + scale(36) + scale(12),
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(12),
    paddingHorizontal: scale(16),
    paddingVertical: verticalScale(14),
    minHeight: 56,
  },
  iconTile: {
    width: scale(36),
    height: scale(36),
    borderRadius: moderateScale(10),
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1, minWidth: 0 },
  rowDesc: { marginTop: verticalScale(2) },
  field: { gap: verticalScale(6) },
  fieldLabel: { marginLeft: scale(2) },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: moderateScale(12),
    minHeight: 50,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
    fontFamily: INTER_FONT[400],
    fontSize: fontSize(16),
  },
  eye: {
    width: 44,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
  },
  fieldError: { marginLeft: scale(2) },
  button: {
    minHeight: 50,
    borderRadius: moderateScale(12),
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: scale(16),
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: scale(10),
    borderWidth: 1,
    borderRadius: moderateScale(12),
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(12),
  },
  noticeText: { flex: 1 },
  sheetBody: {
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(8),
    gap: verticalScale(12),
  },
  sheetHead: { gap: verticalScale(6), marginBottom: verticalScale(4) },
  sheetDesc: {},
  sheetAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(14),
    minHeight: 52,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: scale(16),
    paddingVertical: verticalScale(12),
  },
  detailLabel: { flexShrink: 0 },
  detailValue: { flex: 1, textAlign: "right" },
});
