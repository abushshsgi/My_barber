import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { StyleSheet, View } from "react-native";
import { useAuth } from "../../auth/AuthContext";
import {
  SecurityDivider,
  SecurityGroup,
  SecurityIntro,
  SecurityRow,
  useSecurityTheme,
} from "../../components/security/SecurityKit";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "Security">;

function signInMethodSummary(user: ReturnType<typeof useAuth>["user"]): string {
  if (!user) return "";
  const isGoogle = user.sign_in_method === "google" || !user.phone;
  if (isGoogle) return "Google hisobi orqali";
  return user.phone ? `Telefon raqam · ${user.phone}` : "Telefon raqam";
}

export function SecurityScreen({ navigation }: Props) {
  const t = useSecurityTheme();
  const { user } = useAuth();

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <SettingsNavigationHeader
        title="Kirish va xavfsizlik"
        onBack={() => navigation.goBack()}
        backgroundColor={t.bg}
      />
      <NativeStackScrollBody contentContainerStyle={styles.content}>
        <SecurityIntro>Hisobingiz xavfsizligini boshqaring.</SecurityIntro>
        <SecurityGroup>
          <SecurityRow
            icon="keyRound"
            title="Parol"
            description="Parolni o'rnating yoki o'zgartiring."
            onPress={() => navigation.navigate("SecurityPassword")}
          />
          <SecurityDivider />
          <SecurityRow
            icon="smartphone"
            title="Kirish usuli"
            description={signInMethodSummary(user) || null}
            onPress={() => navigation.navigate("SecurityLoginMethod")}
          />
          <SecurityDivider />
          <SecurityRow
            icon="laptop"
            title="Faol sessiyalar"
            description="Hisobingiz ochiq bo'lgan qurilmalar ro'yxati."
            onPress={() => navigation.navigate("SecuritySessions")}
          />
        </SecurityGroup>
      </NativeStackScrollBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  content: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(40),
  },
});
