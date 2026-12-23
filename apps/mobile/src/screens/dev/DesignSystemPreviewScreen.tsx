import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  COMPONENT_DIMENSIONS,
  ICON_SIZES,
  MOBILE_COLORS_DARK,
  MOBILE_COLORS_LIGHT,
  MOTION,
  SPACING,
  TYPOGRAPHY_TOKENS,
  type TypographyToken,
} from "@mybarber/shared/design-system";
import { ChatInputBar } from "../../components/morph/chat/ChatInputBar";
import { PressableFeedback } from "../../components/ui/PressableFeedback";
import { AppIcon } from "../../components/ui/AppIcon";
import { AppText } from "../../components/ui/AppText";
import { NavChevron } from "../../components/ui/NavChevron";
import { NativeBackButton, NativeHeaderIconButton } from "../../components/ui/NativeBackButton";
import { LanguageSettingsPanel } from "../../components/profile/LanguageSettingsPanel";
import { NativeHeader } from "../../components/ui/NativeHeader";
import { SettingsGroup, SettingsRow } from "../../components/ui/SettingsKit";
import { AppSwitch } from "../../components/ui/AppSwitch";
import { SettingsSwitchRow } from "../../components/settings/SettingsSwitchRow";
import { AiUsageLimitsPanel } from "../../components/settings/AiUsageLimitsPanel";
import { DynamicAppIcon } from "../../components/ui/DynamicAppIcon";
import { APP_ICONS, type AppIconName } from "../../lib/app-icons";
import { useShellTheme } from "../../lib/useShellTheme";
import { interFontFamilyForWeight } from "../../theme/app-font";
import { typographyStyle } from "../../theme/typography";
import { moderateScale, scale, verticalScale } from "../../utils/responsive";

const FIXTURE_NOTE =
  "Fixture preview — production autentifikatsiyasi talab qilinadi; haqiqiy akkaunt maʼlumotlari ko‘rsatilmaydi.";

const SAMPLE_UZ =
  "O'zbek: Juda uzun foydalanuvchi nomi va obuna narxi — 1 299 000 so'm / oy";
const SAMPLE_RU = "Русский: длинное название тарифа и подписки";
const SAMPLE_EN = "English: typography, settings, and icons";

const KEY_ICONS: AppIconName[] = [
  "back",
  "close",
  "chevron",
  "search",
  "plus",
  "check",
  "camera",
  "image",
  "share",
  "download",
  "bookmark",
  "menu",
  "settings",
  "info",
];

const AI_LIMITS_PLANS = [
  {
    code: "starter",
    name_uz: "Starter",
    name_ru: "Starter",
    name_en: "Starter",
    price_uzs: 9990,
    period_days: 30,
    morph_ai_monthly: 5,
    morph_studio_monthly: 0,
    morph_chat_tokens_monthly: 50000,
    family_members_max: 0,
    family_unlimited: false,
    morph_care: false,
    badge: "basic" as const,
    sort_order: 1,
    highlight: false,
    features: [],
  },
  {
    code: "plus",
    name_uz: "Plus",
    name_ru: "Plus",
    name_en: "Plus",
    price_uzs: 29990,
    period_days: 30,
    morph_ai_monthly: 20,
    morph_studio_monthly: 30,
    morph_chat_tokens_monthly: 150000,
    family_members_max: 2,
    family_unlimited: false,
    morph_care: true,
    badge: "plus" as const,
    sort_order: 2,
    highlight: true,
    features: [],
  },
  {
    code: "pro",
    name_uz: "Pro",
    name_ru: "Pro",
    name_en: "Pro",
    price_uzs: 69990,
    period_days: 30,
    morph_ai_monthly: 100,
    morph_studio_monthly: 150,
    morph_chat_tokens_monthly: 500000,
    family_members_max: null,
    family_unlimited: true,
    morph_care: true,
    badge: "pro" as const,
    sort_order: 3,
    highlight: false,
    features: [],
  },
];

type AiLimitsScenario =
  | "pct0"
  | "pct50"
  | "pct100"
  | "overage"
  | "unlimited"
  | "free"
  | "highest"
  | "loading"
  | "error";

function aiLimitsScenarioProps(scenario: AiLimitsScenario) {
  if (scenario === "loading") {
    return {
      me: null,
      chatLimits: null,
      meLoading: true,
      limitsLoading: true,
      meError: null as string | null,
    };
  }
  if (scenario === "error") {
    return {
      me: null,
      chatLimits: null,
      meLoading: false,
      limitsLoading: false,
      meError: "Serverga ulanmadi",
    };
  }
  const chatUsed =
    scenario === "pct0"
      ? 0
      : scenario === "pct50"
        ? 5000
        : scenario === "overage"
          ? 12636
          : scenario === "unlimited"
            ? 1200
            : 10000;
  const chatLimit = scenario === "unlimited" ? 0 : 10000;
  const chatRemaining =
    scenario === "pct100" ? 0 : scenario === "overage" ? 0 : Math.max(0, chatLimit - chatUsed);
  const planCode =
    scenario === "free" ? "free" : scenario === "highest" ? "pro" : "plus";
  const hasActive = scenario !== "free";
  return {
    me: {
      has_active: hasActive,
      subscription: null,
      usage: {
        morph_ai_used: scenario === "free" ? 0 : 3,
        morph_ai_limit: scenario === "free" ? 1 : 15,
        morph_ai_remaining: scenario === "free" ? 1 : 12,
        morph_ai_unlimited: false,
        morph_studio_used: 1,
        morph_studio_limit: 5,
        morph_studio_remaining: 4,
        morph_studio_unlimited: false,
        morph_chat_tokens_used: chatUsed,
        morph_chat_tokens_limit: chatLimit,
        morph_chat_tokens_remaining: chatRemaining,
        morph_chat_tokens_unlimited: scenario === "unlimited",
        period_start: "2026-12-01",
        period_end: "2026-12-31",
      },
      badge: planCode === "pro" ? "pro" : planCode === "plus" ? "plus" : null,
      morph_care: planCode !== "free",
      current_plan_code: planCode,
      current_plan: AI_LIMITS_PLANS.find((p) => p.code === planCode) ?? null,
      upgrade: planCode === "pro" ? null : { plan_code: planCode === "free" ? "starter" : "pro" },
    },
    chatLimits: {
      daily_limit: chatLimit,
      daily_used: chatUsed,
      daily_remaining: chatRemaining,
      token_limit: chatLimit,
      token_used: chatUsed,
      token_remaining: chatRemaining,
      token_unlimited: scenario === "unlimited",
      reset_at: null,
    },
    meLoading: false,
    limitsLoading: false,
    meError: null as string | null,
  };
}

const ICON_ROLE_KEYS: (keyof typeof ICON_SIZES)[] = [
  "micro",
  "inline",
  "chevron",
  "button",
  "header",
  "navigation",
  "feature",
  "emptyState",
];

export function DesignSystemPreviewScreen({ navigation }: { navigation: { goBack: () => void } }) {
  const insets = useSafeAreaInsets();
  const pal = useShellTheme();
  const [composer, setComposer] = useState("Try-on haqida savol…");
  const [aiLimitsScenario, setAiLimitsScenario] = useState<AiLimitsScenario>("pct50");
  const aiFixture = aiLimitsScenarioProps(aiLimitsScenario);
  const light = MOBILE_COLORS_LIGHT;
  const dark = MOBILE_COLORS_DARK;

  return (
    <View style={[styles.root, { backgroundColor: pal.bg }]}>
      <NativeHeader title="Design system" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: scale(SPACING.screen),
          paddingBottom: insets.bottom + verticalScale(32),
          gap: verticalScale(SPACING.comfortable),
        }}
      >
        <AppText variant="caption" colorRole="secondary">
          {FIXTURE_NOTE}
        </AppText>

        <Section title="LANGUAGE SCREEN FIXTURE (Minimal Premium)">
          <LanguageSettingsPanel selected="uz" onSelect={() => {}} preview />
        </Section>

        <Section title="SWITCH (AppSwitch · monochrome)">
          <View style={{ flexDirection: "row", gap: scale(16), alignItems: "center" }}>
            <AppSwitch value={false} onValueChange={() => {}} />
            <AppSwitch value onValueChange={() => {}} />
          </View>
          <View style={[styles.groupFixture, { borderColor: pal.border }]}>
            <SettingsSwitchRow
              icon="notifications"
              title="Push bildirishnomalar"
              description="26dp guruh orasi · 48dp touch · 6dp progress (limit ekrani)"
              value
              onValueChange={() => {}}
              expandableDescription
              last
            />
          </View>
        </Section>

        <Section title="SETTINGS FIXTURE (Minimal Premium · 3 + 7 + logout)">
          <SettingsGroup morph minimalPremium>
            <SettingsRow morph minimalPremium title="Shaxsiy ma'lumotlar" icon="userRound" onPress={() => {}} />
            <SettingsRow morph minimalPremium title="Moslashtirish" icon="sliders" onPress={() => {}} />
            <SettingsRow
              morph
              minimalPremium
              title="Til"
              subtitle="O'zbek"
              icon="globe"
              onPress={() => {}}
              last
            />
          </SettingsGroup>
          <SettingsGroup morph minimalPremium>
            <SettingsRow morph minimalPremium title="Ko'rinish" subtitle="Yorug'" icon="sun" onPress={() => {}} />
            <SettingsRow morph minimalPremium title="Limitlar" subtitle="42%" icon="usageChart" onPress={() => {}} />
            <SettingsRow morph minimalPremium title="Yordam" icon="headphones" onPress={() => {}} last />
          </SettingsGroup>
          <SettingsGroup morph minimalPremium>
            <SettingsRow
              morph
              minimalPremium
              title="Chiqish"
              icon="logout"
              destructive
              onPress={() => {}}
              last
            />
          </SettingsGroup>
          <View style={styles.navRowFixture}>
            <AppText variant="rowLabel" colorRole="primary" style={{ flex: 1 }}>
              Navigatsiya qatori
            </AppText>
            <NavChevron />
          </View>
        </Section>

        <Section title="PROFILE FIXTURE (Minimal Premium)">
          <AppText variant="heading" colorRole="primary">
            Profil
          </AppText>
          <View style={styles.profileFixture}>
            <View style={styles.avatarFixtureMono} />
            <View style={{ flex: 1, gap: verticalScale(6) }}>
              <AppText variant="navigationTitle" colorRole="primary">
                {SAMPLE_UZ}
              </AppText>
              <AppText variant="secondary" colorRole="secondary">
                user@example.com
              </AppText>
            </View>
            <NavChevron />
          </View>
          <View style={[styles.profileSubCard, { borderColor: pal.border }]}>
            <View style={styles.profileSubTop}>
              <View style={{ flex: 1, gap: verticalScale(4) }}>
                <AppText variant="metadata" colorRole="secondary" style={{ fontWeight: "500" }}>
                  Obuna
                </AppText>
                <AppText style={{ ...typographyStyle("heading"), fontSize: 26, color: pal.fg }}>
                  12
                </AppText>
                <AppText variant="secondary" colorRole="secondary">
                  Try-on: 3 / 15 ishlatilgan, 12 qoldi
                </AppText>
              </View>
              <View style={[styles.ringFixture, { borderColor: pal.border }]}>
                <AppText variant="metadata" colorRole="primary" style={{ fontWeight: "600" }}>
                  80%
                </AppText>
              </View>
            </View>
            <View style={[styles.profileSubDivider, { backgroundColor: pal.border }]} />
            <PressableFeedback style={styles.profileSubNav}>
              <AppText variant="rowLabel" colorRole="primary" style={{ flex: 1 }}>
                Obuna va imkoniyatlar
              </AppText>
              <NavChevron />
            </PressableFeedback>
          </View>
          <View style={styles.profileQuickRow}>
            {(
              [
                { label: "Hamyon", icon: "wallet" as const },
                { label: "Looks", icon: "images" as const },
                { label: "Try-on", icon: "sparkles" as const },
              ] as const
            ).map(({ label, icon }) => (
              <View key={label} style={[styles.profileQuickTile, { borderColor: pal.border }]}>
                <AppIcon name={icon} size="navigation" color={pal.fg} strokeVariant="ui" />
                <AppText variant="secondary" colorRole="primary" style={{ fontWeight: "500" }}>
                  {label}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="TYPOGRAPHY ROLES">
          {(Object.keys(TYPOGRAPHY_TOKENS) as TypographyToken[]).map((token) => (
            <View key={token} style={styles.row}>
              <AppText variant="caption" colorRole="secondary" style={styles.tokenLabel}>
                {token}
              </AppText>
              <AppText variant={token} colorRole="primary">
                {token}
              </AppText>
            </View>
          ))}
        </Section>

        <Section title="ICON ROLES (kanonik)">
          {ICON_ROLE_KEYS.map((key) => (
            <View key={key} style={styles.iconSizeRow}>
              <AppIcon name="settings" size={key} color={pal.fg} />
              <AppText variant="secondary">
                {key} — {ICON_SIZES[key]}dp
              </AppText>
            </View>
          ))}
        </Section>

        <Section title="SEMANTIC ICONS">
          <View style={styles.iconGrid}>
            {KEY_ICONS.map((name) => (
              <View key={name} style={styles.iconCell}>
                <AppIcon
                  name={name}
                  size={name === "chevron" ? "chevron" : "button"}
                  color={pal.fg}
                  strokeVariant={name === "chevron" ? "chevron" : "ui"}
                />
                <AppText variant="caption" colorRole="secondary">
                  {name}
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="SUBSCRIPTION CARD FIXTURE (profile paywall preview)">
          <View style={[styles.cardFixture, { borderColor: pal.border }]}>
            <AppText variant="sectionTitle" colorRole="primary">
              Pro
            </AppText>
            <View style={styles.priceRow}>
              <AppText style={{ ...typographyStyle("heading"), color: pal.fg }}>
                129 000
              </AppText>
              <AppText variant="metadata" colorRole="secondary">
                so'm / oy
              </AppText>
            </View>
            <View style={styles.featRow}>
              <AppIcon name="check" size="button" color={pal.fg} strokeVariant="ui" />
              <AppText variant="body" colorRole="primary">
                Try-on va chat limitlari
              </AppText>
            </View>
          </View>
        </Section>

        <Section title="TRY-ON ACTION FIXTURE">
          <View style={styles.tryOnRow}>
            <PressableFeedback style={[styles.tryOnBtn, { backgroundColor: pal.fg }]}>
              <AppIcon name="camera" size="button" color={pal.onAccent} strokeVariant="ui" />
              <AppText variant="button" style={{ color: pal.onAccent }}>
                Kamera
              </AppText>
            </PressableFeedback>
            <PressableFeedback style={[styles.tryOnBtnLight, { borderColor: pal.border }]}>
              <AppIcon name="image" size="button" color={pal.fg} strokeVariant="ui" />
              <AppText variant="button" colorRole="primary">
                Galereya
              </AppText>
            </PressableFeedback>
          </View>
        </Section>

        <Section title="RESULTS GRID FIXTURE (3:4)">
          <View style={styles.resultsGrid}>
            {[1, 2, 3, 4].map((n) => (
              <View key={n} style={styles.resultsCard}>
                <View style={styles.resultsImgWrap}>
                  <View style={[styles.resultsImgPh, { backgroundColor: pal.surface }]} />
                  <View style={styles.resultsActions}>
                    <AppIcon name="share" size="button" color={pal.fg} strokeVariant="ui" />
                    <AppIcon name="download" size="button" color={pal.fg} strokeVariant="ui" />
                    <AppIcon name="bookmark" size="button" color={pal.fg} strokeVariant="ui" />
                  </View>
                </View>
                <AppText variant="secondary" colorRole="primary" numberOfLines={1}>
                  #{n} Fade classic
                </AppText>
              </View>
            ))}
          </View>
        </Section>

        <Section title="WEATHER CARD FIXTURE">
          <LinearGradient
            colors={["#1e3a5f", "#0f172a"]}
            style={styles.weatherFixture}
          >
            <AppText variant="sectionLabel" style={{ color: "rgba(255,255,255,0.88)" }}>
              OB-HAVO
            </AppText>
            <View style={styles.weatherTempRow}>
              <AppText variant="display" style={{ color: "#fff" }}>
                24°
              </AppText>
              <AppIcon name="cloudSun" size="header" color="#fff" strokeVariant="ui" />
            </View>
            <AppText variant="button" style={{ color: "#fff" }}>
              Qisman bulutli
            </AppText>
            <AppText variant="caption" style={{ color: "rgba(255,255,255,0.92)" }}>
              Nam 42% · Shamol 12 km/h
            </AppText>
          </LinearGradient>
        </Section>

        <Section title="CHAT COMPOSER FIXTURE">
          <ChatInputBar
            value={composer}
            onChange={setComposer}
            onSend={() => setComposer("")}
            placeholder="Savolingizni yozing…"
          />
        </Section>

        <Section title="INPUT FIXTURE">
          <TextInput
            placeholder="Ism familiya"
            placeholderTextColor={pal.muted}
            style={[
              styles.input,
              typographyStyle("body"),
              { color: pal.fg, borderColor: pal.border, backgroundColor: pal.card },
            ]}
          />
        </Section>

        <Section title="NOTIFICATIONS INBOX FIXTURE">
          {[1, 2, 3].map((id) => (
            <PressableFeedback key={id} accessibilityRole="button">
              <View style={[styles.notifRow, { backgroundColor: pal.card, borderColor: pal.border }]}>
                <View style={[styles.notifIcon, { backgroundColor: pal.iconTile }]}>
                  {id === 1 ? (
                    <View style={[styles.dotFixture, { backgroundColor: pal.fg, borderColor: pal.card }]} />
                  ) : null}
                  <AppIcon
                    name={id === 2 ? "sparkles" : id === 3 ? "activity" : "bell"}
                    size="settings"
                    color={pal.fg}
                    strokeVariant="ui"
                  />
                </View>
                <View style={{ flex: 1, gap: verticalScale(4) }}>
                  <AppText variant="button" colorRole="primary" numberOfLines={2}>
                    {id === 1 ? SAMPLE_UZ : "AI kvotasi yangilandi"}
                  </AppText>
                  <AppText variant="metadata" colorRole="secondary" numberOfLines={2}>
                    Fixture matn — haqiqiy push emas
                  </AppText>
                </View>
                <AppText variant="caption" colorRole="secondary">
                  {id === 1 ? "2 soat" : "Bugun"}
                </AppText>
              </View>
            </PressableFeedback>
          ))}
          <View style={[styles.emptyFixture, { borderColor: pal.border }]}>
            <AppIcon name="bellOff" size="feature" color={pal.fg} strokeVariant="ui" />
            <AppText variant="sectionTitle" colorRole="primary">
              Bildirishnoma yo‘q
            </AppText>
            <AppText variant="metadata" colorRole="secondary" style={{ textAlign: "center" }}>
              Empty state fixture
            </AppText>
          </View>
        </Section>

        <Section title="NOTIFICATION PREFS FIXTURE">
          <View style={[styles.groupFixture, { borderColor: pal.border }]}>
            <SettingsSwitchRow
              icon="notifications"
              title={SAMPLE_UZ}
              description="Push master · OS ruxsati alohida"
              value
              onValueChange={() => {}}
            />
            <SettingsSwitchRow
              icon="activity"
              title="AI limit ogohlantirishlari"
              description={SAMPLE_RU}
              value={false}
              onValueChange={() => {}}
              expandableDescription
              last
            />
          </View>
        </Section>

        <Section title="AI LIMITS FIXTURE">
          <View style={styles.fixtureChips}>
            {(
              [
                "pct0",
                "pct50",
                "pct100",
                "overage",
                "unlimited",
                "free",
                "highest",
                "loading",
                "error",
              ] as AiLimitsScenario[]
            ).map((key) => (
              <Pressable
                key={key}
                onPress={() => setAiLimitsScenario(key)}
                style={[
                  styles.fixtureChip,
                  {
                    borderColor: pal.border,
                    backgroundColor: aiLimitsScenario === key ? pal.fg : pal.card,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  style={{ color: aiLimitsScenario === key ? pal.bg : pal.fg }}
                >
                  {key}
                </AppText>
              </Pressable>
            ))}
          </View>
          <AiUsageLimitsPanel
            plans={AI_LIMITS_PLANS}
            me={aiFixture.me}
            chatLimits={aiFixture.chatLimits}
            meLoading={aiFixture.meLoading}
            limitsLoading={aiFixture.limitsLoading}
            meError={aiFixture.meError}
            limitNotify
            onLimitNotifyChange={() => {}}
            onUpgrade={() => {}}
          />
          <View style={[styles.skeletonRowFixture, { backgroundColor: pal.iconTile, borderColor: pal.border }]} />
        </Section>

        <Section title="AVATAR BOTTOM SHEET FIXTURE">
          <View style={[styles.sheetFixture, { backgroundColor: pal.card, borderColor: pal.border }]}>
            <View style={[styles.sheetHandle, { backgroundColor: pal.muted }]} />
            <AppText variant="sectionTitle" colorRole="primary">
              Profil rasmi
            </AppText>
            <PressableFeedback style={styles.sheetAction}>
              <AppIcon name="camera" size="button" color={pal.fg} strokeVariant="ui" />
              <AppText variant="button" colorRole="primary">
                Kamera
              </AppText>
            </PressableFeedback>
            <PressableFeedback style={styles.sheetAction}>
              <AppIcon name="image" size="button" color={pal.fg} strokeVariant="ui" />
              <AppText variant="button" colorRole="primary">
                Galereya
              </AppText>
            </PressableFeedback>
            <Pressable accessibilityRole="button">
              <AppText variant="button" colorRole="secondary" style={{ textAlign: "center", paddingVertical: verticalScale(12) }}>
                Bekor qilish
              </AppText>
            </Pressable>
          </View>
        </Section>

        <Section title="STATES">
          <View style={styles.iconSizeRow}>
            <ActivityIndicator color={pal.fg} />
            <AppText variant="secondary">Yuklanmoqda…</AppText>
          </View>
          <View style={[styles.errorBox, { backgroundColor: "rgba(220,38,38,0.1)" }]}>
            <AppIcon name="alert" size="button" color="#DC2626" strokeVariant="ui" />
            <AppText variant="metadata" style={{ color: "#DC2626", flex: 1 }}>
              Tarmoq xatosi — qayta urinib ko‘ring
            </AppText>
          </View>
        </Section>

        <Section title="LIGHT THEME SWATCH">
          <View style={[styles.swatch, { backgroundColor: light.background, borderColor: light.border }]}>
            <AppText variant="body" style={{ color: light.primaryText }}>
              #FFFFFF fon
            </AppText>
          </View>
        </Section>

        <Section title="DARK THEME SWATCH (#101010)">
          <View style={[styles.swatch, styles.darkPanel, { backgroundColor: dark.background, borderColor: dark.border }]}>
            <AppText variant="body" style={{ color: dark.primaryText }}>
              Dark matn
            </AppText>
            <AppText variant="metadata" style={{ color: dark.secondaryText }}>
              Ikkinchi daraja
            </AppText>
            <View style={styles.navRowFixture}>
              <AppText variant="rowLabel" style={{ color: dark.primaryText, flex: 1 }}>
                Qator
              </AppText>
              <AppIcon name="chevron" size="chevron" color={dark.secondaryText} strokeVariant="chevron" />
            </View>
          </View>
        </Section>

        <Section title="LOCALIZATION STRESS">
          <AppText variant="body">{SAMPLE_UZ}</AppText>
          <AppText variant="body">{SAMPLE_RU}</AppText>
          <AppText variant="body">{SAMPLE_EN}</AppText>
        </Section>

        <Section title="FONT WEIGHTS">
          {([400, 500, 600, 700] as const).map((w) => (
            <AppText
              key={w}
              style={{ ...typographyStyle("body"), fontFamily: interFontFamilyForWeight(w) }}
            >
              Inter {w}
            </AppText>
          ))}
        </Section>

        <Section title={`BUTTON FEEDBACK (${MOTION.press}ms, scale 0.98)`}>
          <PressableFeedback style={[styles.primaryBtn, { backgroundColor: pal.fg }]} pressedOpacity={0.92}>
            <AppText variant="button" style={{ color: pal.onAccent }}>
              PressableFeedback demo
            </AppText>
          </PressableFeedback>
        </Section>

        <Section title="LARGE FONT SAMPLE">
          <AppText variant="rowLabel" colorRole="primary" maxFontSizeMultiplier={2}>
            {SAMPLE_UZ}
          </AppText>
        </Section>

        <Section title="NAVIGATION CHROME">
          <View style={styles.navRow}>
            <NativeBackButton minimal onPress={() => navigation.goBack()} color={pal.fg} />
            <AppText variant="navigationTitle" colorRole="primary" style={{ flex: 1, textAlign: "center" }}>
              Title
            </AppText>
            <NativeHeaderIconButton
              name="info"
              onPress={() => {}}
              accessibilityLabel="About"
              color={pal.fg}
              iconSize="settingsHeader"
            />
          </View>
        </Section>

        <Section title="DYNAMIC GLYPH BRIDGE">
          <View style={styles.iconSizeRow}>
            <DynamicAppIcon name="notifications-outline" size="settings" color={pal.fg} />
            <AppText variant="secondary">Legacy → Lucide</AppText>
          </View>
        </Section>

        <AppText variant="footerVersion" colorRole="secondary" style={{ textAlign: "center" }}>
          MySaloon · 3.5.0 · {Object.keys(APP_ICONS).length} ikon
        </AppText>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="sectionLabel" colorRole="secondary">
        {title}
      </AppText>
      <View style={{ gap: verticalScale(SPACING.compact) }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  section: { gap: verticalScale(SPACING.compact) },
  row: { gap: verticalScale(4) },
  tokenLabel: { textTransform: "uppercase", letterSpacing: 0.4 },
  iconGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: moderateScale(SPACING.iconText),
  },
  iconCell: {
    width: "22%",
    alignItems: "center",
    gap: verticalScale(4),
  },
  iconSizeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: verticalScale(COMPONENT_DIMENSIONS.headerBar),
  },
  navRowFixture: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
    paddingHorizontal: scale(SPACING.iconText),
  },
  groupFixture: {
    borderWidth: 1,
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    overflow: "hidden",
    paddingVertical: verticalScale(SPACING.micro),
  },
  profileFixture: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  avatarFixtureMono: {
    width: scale(60),
    height: scale(60),
    borderRadius: scale(30),
    backgroundColor: "#111111",
  },
  profileSubCard: {
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: scale(SPACING.screen),
    paddingTop: verticalScale(SPACING.screen),
    paddingBottom: verticalScale(SPACING.micro),
    gap: verticalScale(SPACING.compact),
  },
  profileSubTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(SPACING.iconText),
  },
  ringFixture: {
    width: scale(56),
    height: scale(56),
    borderRadius: scale(28),
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  profileSubDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: -scale(SPACING.screen),
  },
  profileSubNav: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
    gap: moderateScale(SPACING.iconText),
  },
  profileQuickRow: {
    flexDirection: "row",
    gap: moderateScale(SPACING.compact),
  },
  profileQuickTile: {
    flex: 1,
    borderRadius: moderateScale(16),
    borderWidth: StyleSheet.hairlineWidth,
    padding: scale(SPACING.iconText),
    gap: verticalScale(SPACING.compact),
    minHeight: verticalScale(88),
  },
  cardFixture: {
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    padding: scale(SPACING.iconText),
    gap: verticalScale(SPACING.compact),
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: moderateScale(SPACING.compact),
  },
  featRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.compact),
  },
  primaryBtn: {
    minHeight: verticalScale(COMPONENT_DIMENSIONS.standardButton),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.buttonRadiusLg),
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: scale(SPACING.screen),
    marginTop: verticalScale(SPACING.compact),
  },
  tryOnRow: {
    flexDirection: "row",
    gap: moderateScale(SPACING.compact),
  },
  tryOnBtn: {
    flex: 1,
    minHeight: verticalScale(56),
    borderRadius: moderateScale(16),
    alignItems: "center",
    justifyContent: "center",
    gap: verticalScale(SPACING.micro),
  },
  resultsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: moderateScale(SPACING.compact),
  },
  resultsCard: {
    flexBasis: "47%",
    maxWidth: "48%",
    gap: verticalScale(6),
  },
  resultsImgWrap: {
    aspectRatio: 3 / 4,
    borderRadius: moderateScale(18),
    overflow: "hidden",
    backgroundColor: "#EEE",
  },
  resultsImgPh: { flex: 1 },
  resultsActions: {
    position: "absolute",
    right: scale(8),
    top: verticalScale(8),
    gap: moderateScale(6),
    alignItems: "center",
  },
  weatherFixture: {
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    padding: scale(SPACING.iconText),
    gap: verticalScale(SPACING.compact),
  },
  weatherTempRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
  },
  tryOnBtnLight: {
    flex: 1,
    minHeight: verticalScale(56),
    borderRadius: moderateScale(16),
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    gap: verticalScale(SPACING.micro),
  },
  input: {
    minHeight: verticalScale(COMPONENT_DIMENSIONS.inputFieldMin),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.inputRadius),
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: scale(SPACING.iconText),
    paddingVertical: verticalScale(SPACING.compact),
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.compact),
    padding: scale(SPACING.iconText),
    borderRadius: moderateScale(12),
  },
  swatch: {
    borderRadius: moderateScale(12),
    borderWidth: StyleSheet.hairlineWidth,
    padding: scale(SPACING.iconText),
    gap: verticalScale(4),
  },
  darkPanel: {
    paddingVertical: verticalScale(SPACING.iconText),
  },
  notifRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: moderateScale(SPACING.iconText),
    padding: moderateScale(SPACING.iconText),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  notifIcon: {
    width: scale(40),
    height: scale(40),
    borderRadius: moderateScale(12),
    alignItems: "center",
    justifyContent: "center",
  },
  dotFixture: {
    position: "absolute",
    top: verticalScale(2),
    right: scale(2),
    width: scale(8),
    height: scale(8),
    borderRadius: moderateScale(4),
    borderWidth: 1.5,
    zIndex: 1,
  },
  emptyFixture: {
    alignItems: "center",
    gap: verticalScale(8),
    paddingVertical: verticalScale(28),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
  },
  skeletonRowFixture: {
    height: verticalScale(120),
    borderRadius: moderateScale(COMPONENT_DIMENSIONS.settingsGroupRadius),
    borderWidth: StyleSheet.hairlineWidth,
    opacity: 0.45,
  },
  sheetFixture: {
    borderTopLeftRadius: moderateScale(20),
    borderTopRightRadius: moderateScale(20),
    borderWidth: StyleSheet.hairlineWidth,
    padding: scale(SPACING.screen),
    gap: verticalScale(SPACING.compact),
  },
  sheetHandle: {
    alignSelf: "center",
    width: scale(40),
    height: verticalScale(4),
    borderRadius: 2,
    marginBottom: verticalScale(SPACING.micro),
  },
  sheetAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: moderateScale(SPACING.iconText),
    minHeight: verticalScale(COMPONENT_DIMENSIONS.compactListRowTouch),
  },
  fixtureChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: moderateScale(6),
    marginBottom: verticalScale(8),
  },
  fixtureChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: moderateScale(999),
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(6),
  },
});