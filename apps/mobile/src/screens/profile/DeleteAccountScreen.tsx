import { AppIcon } from "../../components/ui/AppIcon";
import { useTranslation } from "react-i18next";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { NativeHeader } from "../../components/ui/NativeHeader";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { useAuth } from "../../auth/AuthContext";
import { deleteMyAccount } from "../../api/account";
import { useShellTheme } from "../../lib/useShellTheme";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import {
  fontSize,
  moderateScale,
  scale,
  verticalScale,
} from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "DeleteAccount">;

type Step = "confirm" | "success";

export function DeleteAccountScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const pal = useShellTheme();
  const [step, setStep] = useState<Step>("confirm");
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await deleteMyAccount();
      setStep("success");
      setTimeout(() => {
        signOut();
      }, 2000);
    } catch (err) {
      Alert.alert(
        t("common.error"),
        err instanceof Error ? err.message : t("profile.deleteError"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: pal.bg }]}>
      <StatusBar style={pal.status} />
      <NativeHeader title={t("profile.deleteAccount")} onBack={() => navigation.goBack()} />

      <NativeStackScrollBody contentContainerStyle={styles.content}>
        {step === "confirm" && (
          <View style={styles.card}>
            <View style={[styles.iconBox, { backgroundColor: "#FEE2E2" }]}>
              <AppIcon name="warning" size="emptyState" color="#DC2626" strokeVariant="ui" />
            </View>
            <Text style={[styles.title, { color: pal.fg, fontFamily: pal.font.fontFamily }]}>
              {t("profile.deleteConfirmTitle")}
            </Text>
            <Text style={[styles.body, { color: pal.muted, fontFamily: pal.font.fontFamily }]}>
              {t("profile.deleteConfirmBody")}
            </Text>
            <Text style={[styles.warning, { color: "#DC2626", fontFamily: pal.font.fontFamily }]}>
              {t("profile.deleteWarning")}
            </Text>

            <Pressable
              onPress={handleDelete}
              disabled={loading}
              style={({ pressed }) => [
                styles.button,
                styles.deleteButton,
                pressed && styles.buttonPressed,
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.buttonText}>{t("profile.deleteRequest")}</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => navigation.goBack()}
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            >
              <Text style={[styles.buttonText, styles.cancelText]}>{t("common.cancel")}</Text>
            </Pressable>
          </View>
        )}

        {step === "success" && (
          <View style={styles.card}>
            <View style={[styles.iconBox, { backgroundColor: "#D1FAE5" }]}>
              <AppIcon name="verified" size="emptyState" color="#059669" strokeVariant="ui" />
            </View>
            <Text style={[styles.title, { color: pal.fg, fontFamily: pal.font.fontFamily }]}>
              {t("profile.deleteSuccessTitle")}
            </Text>
            <Text style={[styles.body, { color: pal.muted, fontFamily: pal.font.fontFamily }]}>
              {t("profile.deleteSuccessBody")}
            </Text>
            <ActivityIndicator size="large" color={pal.accent} style={{ marginTop: verticalScale(16) }} />
          </View>
        )}
      </NativeStackScrollBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    padding: scale(16),
    paddingTop: verticalScale(24),
  },
  card: {
    padding: scale(20),
    borderRadius: moderateScale(20),
    borderWidth: StyleSheet.hairlineWidth,
    gap: verticalScale(16),
  },
  iconBox: {
    width: scale(64),
    height: scale(64),
    borderRadius: moderateScale(32),
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  title: {
    fontSize: fontSize(20),
    fontWeight: "700",
    textAlign: "center",
  },
  body: {
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    textAlign: "center",
  },
  warning: {
    fontSize: fontSize(13),
    fontWeight: "600",
    textAlign: "center",
    marginTop: verticalScale(8),
  },
  button: {
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(14),
    alignItems: "center",
  },
  buttonPressed: { opacity: 0.7 },
  deleteButton: {
    backgroundColor: "#DC2626",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: fontSize(15),
    fontWeight: "600",
  },
  cancelText: {
    color: "#6B7280",
  },
});
