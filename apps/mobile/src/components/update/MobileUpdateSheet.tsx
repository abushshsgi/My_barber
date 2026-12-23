import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { MobileUpdateCheck } from "../../api/platform";
import { AppIcon } from "../ui/AppIcon";
import { useShellTheme, type ShellTheme } from "../../lib/useShellTheme";
import { interFontFamilyForWeight } from "../../theme/app-font";
import { typographyStyle } from "../../theme/typography";
import { moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = {
  visible: boolean;
  update: MobileUpdateCheck | null;
  onDismiss: () => void;
};

export function MobileUpdateSheet({ visible, update, onDismiss }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const styles = useMemo(() => createStyles(pal), [pal]);

  if (!update) return null;

  const required = update.decision === "required_update" || update.update_required;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={required ? undefined : onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <AppIcon
            name={required ? "alert" : "download"}
            size="emptyState"
            strokeVariant="emptyState"
            color={pal.fg}
          />
          <Text style={styles.title}>
            {required ? t("about.updateRequiredTitle") : t("about.updateOptionalTitle")}
          </Text>
          {update.latest_version ? (
            <Text style={styles.version}>
              {t("about.latestVersionLine", { version: update.latest_version })}
            </Text>
          ) : null}
          {update.release_notes?.body ? (
            <Text style={styles.body}>{update.release_notes.body}</Text>
          ) : null}
          {update.store_url ? (
            <Pressable
              style={styles.primary}
              onPress={() => void Linking.openURL(update.store_url)}
            >
              <Text style={styles.primaryText}>{t("about.openStore")}</Text>
            </Pressable>
          ) : null}
          {!required ? (
            <Pressable onPress={onDismiss}>
              <Text style={styles.secondary}>{t("about.updateLater")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function createStyles(pal: ShellTheme) {
  const subheading = typographyStyle("subheading");
  const secondary = typographyStyle("secondary");
  const button = typographyStyle("button");

  return StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: {
      backgroundColor: pal.card,
      borderTopLeftRadius: scale(20),
      borderTopRightRadius: scale(20),
      padding: scale(24),
      gap: verticalScale(12),
      alignItems: "center",
    },
    title: { ...subheading, color: pal.fg, textAlign: "center" },
    version: { ...secondary, color: pal.muted, textAlign: "center" },
    body: { ...secondary, color: pal.muted, textAlign: "center" },
    primary: {
      marginTop: verticalScale(8),
      backgroundColor: pal.fg,
      paddingHorizontal: scale(24),
      paddingVertical: verticalScale(12),
      borderRadius: scale(12),
      width: "100%",
    },
    primaryText: {
      ...button,
      fontFamily: interFontFamilyForWeight(600),
      color: pal.bg,
      textAlign: "center",
    },
    secondary: { ...secondary, color: pal.muted, paddingVertical: verticalScale(8) },
  });
}