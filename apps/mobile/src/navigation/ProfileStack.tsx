import { Platform, StyleSheet, View } from "react-native";
import { createStackNavigator } from "@react-navigation/stack";
import { useAuth } from "../auth/AuthContext";
import { useMorphAppearance } from "../lib/MorphAppearanceContext";
import { LoginScreen } from "../screens/LoginScreen";
import { MorphPaywallScreen } from "../screens/morph/MorphPaywallScreen";
import { NotificationPrefsScreen } from "../screens/profile/NotificationPrefsScreen";
import { NotificationsScreen } from "../screens/profile/NotificationsScreen";
import { OrdersScreen } from "../screens/profile/OrdersScreen";
import { PersonalInfoScreen } from "../screens/profile/PersonalInfoScreen";
import { ProfileHomeScreen } from "../screens/profile/ProfileHomeScreen";
import { SecurityScreen } from "../screens/profile/SecurityScreen";
import { HelpCenterScreen } from "../screens/profile/HelpCenterScreen";
import { PrivacyPolicyScreen } from "../screens/profile/PrivacyPolicyScreen";
import { TermsScreen } from "../screens/profile/TermsScreen";
import { SettingsScreen } from "../screens/profile/SettingsScreen";
import { AboutAppScreen } from "../screens/profile/AboutAppScreen";
import { AppInformationScreen } from "../screens/profile/about/AppInformationScreen";
import { ReleaseDetailScreen } from "../screens/profile/about/ReleaseDetailScreen";
import { ReleaseHistoryScreen } from "../screens/profile/about/ReleaseHistoryScreen";
import { WhatsNewScreen } from "../screens/profile/about/WhatsNewScreen";
import { LanguageScreen } from "../screens/profile/LanguageScreen";
import { DeleteAccountScreen } from "../screens/profile/DeleteAccountScreen";
import { MorphAiSettingsScreen } from "../screens/morph/MorphAiSettingsScreen";
import { SecurityPasswordScreen } from "../screens/profile/SecurityPasswordScreen";
import { SecuritySessionsScreen } from "../screens/profile/SecuritySessionsScreen";
import { SecurityLoginMethodScreen } from "../screens/profile/SecurityLoginMethodScreen";
import { SubscriptionsScreen } from "../screens/profile/SubscriptionsScreen";
import { CancelSubscriptionScreen } from "../screens/profile/CancelSubscriptionScreen";
import { ReferralScreen } from "../screens/profile/ReferralScreen";
import { WalletFaqScreen } from "../screens/wallet/WalletFaqScreen";
import { WalletFreezeScreen } from "../screens/wallet/WalletFreezeScreen";
import { WalletGiftAmountScreen } from "../screens/wallet/WalletGiftAmountScreen";
import { WalletGiftScreen } from "../screens/wallet/WalletGiftScreen";
import { WalletGiftsScreen } from "../screens/wallet/WalletGiftsScreen";
import { WalletGateScreen } from "../screens/wallet/WalletGateScreen";
import { WalletHomeScreen } from "../screens/wallet/WalletHomeScreen";
import { WalletMoreScreen } from "../screens/wallet/WalletMoreScreen";
import { WalletQrPayScreen } from "../screens/wallet/WalletQrPayScreen";
import { WalletRequisitesScreen } from "../screens/wallet/WalletRequisitesScreen";
import { WalletTopUpScreen } from "../screens/wallet/WalletTopUpScreen";
import { WalletTransactionsScreen } from "../screens/wallet/WalletTransactionsScreen";
import { DesignSystemPreviewScreen } from "../screens/dev/DesignSystemPreviewScreen";
import {
  walletFreezeSheet,
  walletFromBottom,
  walletFromRight,
} from "./walletTransitions";

export type ProfileStackParamList = {
  ProfileHome: undefined;
  Orders: undefined;
  Settings: undefined;
  Language: undefined;
  DeleteAccount: undefined;
  MorphAiSettings: undefined;
  PersonalInfo: undefined;
  Security: undefined;
  SecurityPassword: undefined;
  SecuritySessions: undefined;
  SecurityLoginMethod: undefined;
  NotificationPrefs: undefined;
  Notifications: undefined;
  HelpCenter: undefined;
  PrivacyPolicy: undefined;
  Terms: undefined;
  AboutApp: undefined;
  WhatsNew: undefined;
  ReleaseHistory: undefined;
  ReleaseDetail: { releaseId: number };
  AppInformation: undefined;
  DesignSystemPreview: undefined;
  Subscriptions: { highlightPlanCode?: string } | undefined;
  CancelSubscription: undefined;
  MorphPaywall: { reason?: import("../lib/morph-return").PaywallReason; returnTo?: import("../lib/morph-return").MorphReturnTo } | undefined;
  Referrals: undefined;
  WalletGate: undefined;
  WalletHome: undefined;
  WalletTopUp: undefined;
  WalletGift: undefined;
  WalletGiftAmount: {
    recipientUserId: number;
    recipientName: string;
    recipientPhone?: string | null;
    recipientWallet?: string;
  };
  WalletGifts: undefined;
  WalletMore: undefined;
  WalletQrPay: undefined;
  WalletTransactions: undefined;
  WalletRequisites: undefined;
  WalletFreeze: { isFrozen?: boolean };
  WalletFaq: undefined;
};

const Stack = createStackNavigator<ProfileStackParamList>();

/** Profil + wallet — JS stack (webda ham animatsiya ishlaydi). */
export function ProfileStack() {
  const { isAuthenticated } = useAuth();
  const { colors } = useMorphAppearance();

  if (!isAuthenticated) {
    return (
      <View style={styles.loginFill}>
        <LoginScreen />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: colors.bg },
        detachPreviousScreen: Platform.OS !== "web",
        ...walletFromRight,
      }}
    >
      <Stack.Screen name="ProfileHome" component={ProfileHomeScreen} />
      <Stack.Screen name="Orders" component={OrdersScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Language" component={LanguageScreen} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
      <Stack.Screen name="MorphAiSettings" component={MorphAiSettingsScreen} />
      <Stack.Screen name="PersonalInfo" component={PersonalInfoScreen} />
      <Stack.Screen name="Security" component={SecurityScreen} />
      <Stack.Screen name="SecurityPassword" component={SecurityPasswordScreen} />
      <Stack.Screen name="SecuritySessions" component={SecuritySessionsScreen} />
      <Stack.Screen name="SecurityLoginMethod" component={SecurityLoginMethodScreen} />
      <Stack.Screen name="NotificationPrefs" component={NotificationPrefsScreen} />
      <Stack.Screen name="HelpCenter" component={HelpCenterScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="AboutApp" component={AboutAppScreen} />
      <Stack.Screen name="WhatsNew" component={WhatsNewScreen} />
      <Stack.Screen name="ReleaseHistory" component={ReleaseHistoryScreen} />
      <Stack.Screen name="ReleaseDetail" component={ReleaseDetailScreen} />
      <Stack.Screen name="AppInformation" component={AppInformationScreen} />
      {__DEV__ ? (
        <Stack.Screen name="DesignSystemPreview" component={DesignSystemPreviewScreen} />
      ) : null}
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Subscriptions" component={SubscriptionsScreen} />
      <Stack.Screen name="CancelSubscription" component={CancelSubscriptionScreen} />
      <Stack.Screen name="Referrals" component={ReferralScreen} />
      <Stack.Screen
        name="MorphPaywall"
        component={MorphPaywallScreen}
        options={{ cardStyle: { backgroundColor: "#FFFFFF" } }}
      />
      <Stack.Screen name="WalletGate" component={WalletGateScreen} />
      <Stack.Screen
        name="WalletHome"
        component={WalletHomeScreen}
      />
      <Stack.Screen name="WalletTopUp" component={WalletTopUpScreen} options={walletFromRight} />
      <Stack.Screen name="WalletGift" component={WalletGiftScreen} options={walletFromRight} />
      <Stack.Screen name="WalletGiftAmount" component={WalletGiftAmountScreen} options={walletFromRight} />
      <Stack.Screen name="WalletGifts" component={WalletGiftsScreen} options={walletFromRight} />
      <Stack.Screen name="WalletMore" component={WalletMoreScreen} options={walletFromRight} />
      <Stack.Screen name="WalletQrPay" component={WalletQrPayScreen} options={walletFromBottom} />
      <Stack.Screen name="WalletTransactions" component={WalletTransactionsScreen} options={walletFromRight} />
      <Stack.Screen name="WalletRequisites" component={WalletRequisitesScreen} options={walletFromRight} />
      <Stack.Screen name="WalletFreeze" component={WalletFreezeScreen} options={walletFreezeSheet} />
      <Stack.Screen name="WalletFaq" component={WalletFaqScreen} options={walletFromRight} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loginFill: {
    flex: 1,
    width: "100%",
    alignSelf: "stretch",
  },
});
