import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useAboutTheme, type AboutTheme } from "../../lib/about-theme";
import { interFontFamilyForWeight } from "../../theme/app-font";
import { typographyStyle } from "../../theme/typography";
import { scale, verticalScale } from "../../utils/responsive";

type Props = {
  visible: boolean;
  version: string;
  onDismiss: () => void;
};

export function UpToDateSheet({ visible, version, onDismiss }: Props) {
  const { t } = useTranslation();
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{t("about.upToDateTitle")}</Text>
          <Text style={styles.body}>{t("about.upToDateBody", { version })}</Text>
          <Pressable style={styles.btn} onPress={onDismiss}>
            <Text style={styles.btnText}>{t("common.ok", { defaultValue: "OK" })}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(theme: AboutTheme) {
  const subheading = typographyStyle("subheading");
  const body = typographyStyle("body");
  const button = typographyStyle("button");

  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.4)",
    },
    sheet: {
      backgroundColor: theme.bg,
      borderTopLeftRadius: scale(16),
      borderTopRightRadius: scale(16),
      padding: scale(24),
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: theme.divider,
    },
    title: {
      ...subheading,
      textAlign: "center",
      color: theme.fg,
    },
    body: {
      ...body,
      marginTop: verticalScale(10),
      textAlign: "center",
      color: theme.muted,
    },
    btn: {
      marginTop: verticalScale(20),
      alignSelf: "center",
      paddingHorizontal: scale(28),
      paddingVertical: verticalScale(12),
      borderRadius: scale(12),
      backgroundColor: theme.buttonBg,
    },
    btnText: {
      ...button,
      fontFamily: interFontFamilyForWeight(600),
      color: theme.buttonFg,
    },
  });
}