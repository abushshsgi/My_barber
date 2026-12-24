import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import {
  fetchUserSessions,
  revokeOtherSessions,
  revokeUserSession,
  type ApiUserSession,
} from "../../api/sessions";
import {
  DetailRow,
  SecurityButton,
  SecurityDivider,
  SecurityGroup,
  SecurityIntro,
  SecurityNotice,
  SecurityRow,
  SecuritySectionLabel,
  SecuritySheet,
  SheetAction,
  SheetTitle,
  useSecurityTheme,
} from "../../components/security/SecurityKit";
import { AppIcon } from "../../components/ui/AppIcon";
import { AppText } from "../../components/ui/AppText";
import { NativeStackScrollBody } from "../../components/ui/NativeStackScrollBody";
import { SettingsNavigationHeader } from "../../components/ui/SettingsNavigationHeader";
import { cleanApiError, describeSession, formatSessionTime } from "../../lib/session-device";
import type { ProfileStackParamList } from "../../navigation/ProfileStack";
import { scale, verticalScale } from "../../utils/responsive";

type Props = NativeStackScreenProps<ProfileStackParamList, "SecuritySessions">;

type SheetState =
  | { kind: "menu"; session: ApiUserSession }
  | { kind: "details"; session: ApiUserSession }
  | { kind: "confirmOne"; session: ApiUserSession }
  | { kind: "confirmAll" }
  | null;

export function SecuritySessionsScreen({ navigation }: Props) {
  const t = useSecurityTheme();
  const [sessions, setSessions] = useState<ApiUserSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async (mode: "initial" | "refresh" = "initial") => {
    if (mode === "refresh") setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      setSessions(await fetchUserSessions());
    } catch (e) {
      setLoadError(cleanApiError(e, "Sessiyalarni yuklab bo'lmadi."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const current = sessions.find((s) => s.is_current) ?? null;
  const others = sessions.filter((s) => !s.is_current);

  const openSheet = (next: NonNullable<SheetState>) => {
    setActionError(null);
    setSheet(next);
    setSheetOpen(true);
  };
  const closeSheet = () => {
    if (busy) return;
    setSheetOpen(false);
  };

  const endOne = async (session: ApiUserSession) => {
    if (session.is_current) return;
    setBusy(true);
    setActionError(null);
    try {
      await revokeUserSession(session.id);
      setSessions((rows) => rows.filter((s) => s.id !== session.id));
      setSuccess(`${describeSession(session).deviceName} sessiyasi yakunlandi.`);
      setSheetOpen(false);
    } catch (e) {
      setActionError(cleanApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const endAllOthers = async () => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await revokeOtherSessions();
      setSuccess(
        res.revoked_count > 0
          ? `${res.revoked_count} ta sessiya yakunlandi.`
          : "Yakunlanadigan boshqa sessiya topilmadi.",
      );
      setSheetOpen(false);
      await load("refresh");
    } catch (e) {
      setActionError(cleanApiError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      <SettingsNavigationHeader
        title="Faol sessiyalar"
        onBack={() => navigation.goBack()}
        backgroundColor={t.bg}
      />
      <NativeStackScrollBody
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load("refresh")}
            tintColor={t.pal.muted}
            colors={[t.pal.fg]}
          />
        }
      >
        <SecurityIntro>
          Hisobingizga qaysi qurilmalardan kirilganini ko'ring va keraksiz sessiyalarni yakunlang.
        </SecurityIntro>

        {success ? (
          <View style={styles.block}>
            <SecurityNotice tone="success">{success}</SecurityNotice>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.center} accessibilityLabel="Yuklanmoqda">
            <ActivityIndicator color={t.pal.muted} />
          </View>
        ) : loadError ? (
          <View style={styles.block}>
            <SecurityNotice tone="error">{loadError}</SecurityNotice>
            <View style={styles.retry}>
              <SecurityButton tone="secondary" label="Qayta urinish" onPress={() => void load()} />
            </View>
          </View>
        ) : (
          <>
            {current ? (
              <View style={styles.block}>
                <SecuritySectionLabel>Joriy sessiya</SecuritySectionLabel>
                <SecurityGroup>
                  <SessionRow
                    session={current}
                    onPress={() => openSheet({ kind: "details", session: current })}
                  />
                </SecurityGroup>
              </View>
            ) : null}

            <View style={styles.block}>
              <SecuritySectionLabel>Boshqa sessiyalar</SecuritySectionLabel>
              {others.length === 0 ? (
                <View style={[styles.empty, { borderColor: t.border }]}>
                  <AppIcon name="monitorSmartphone" size="header" color={t.pal.muted} />
                  <AppText variant="secondary" colorRole="secondary" style={styles.emptyText}>
                    Boshqa qurilmalarda faol sessiya yo'q.
                  </AppText>
                </View>
              ) : (
                <SecurityGroup>
                  {others.map((s, i) => (
                    <View key={s.id}>
                      {i > 0 ? <SecurityDivider /> : null}
                      <SessionRow
                        session={s}
                        onPress={() => openSheet({ kind: "details", session: s })}
                        onMenu={() => openSheet({ kind: "menu", session: s })}
                      />
                    </View>
                  ))}
                </SecurityGroup>
              )}
            </View>

            {others.length > 0 ? (
              <View style={styles.block}>
                <SecurityButton
                  tone="destructiveSoft"
                  label="Barcha boshqa sessiyalarni yakunlash"
                  onPress={() => openSheet({ kind: "confirmAll" })}
                />
              </View>
            ) : null}
          </>
        )}
      </NativeStackScrollBody>

      <SecuritySheet visible={sheetOpen} onClose={closeSheet}>
        {sheet?.kind === "menu" ? (
          <>
            <SheetTitle title={describeSession(sheet.session).deviceName} />
            <SheetAction
              icon="info"
              label="Qurilma ma'lumotlari"
              onPress={() => setSheet({ kind: "details", session: sheet.session })}
            />
            <SheetAction
              icon="logout"
              label="Sessiyani yakunlash"
              destructive
              onPress={() => setSheet({ kind: "confirmOne", session: sheet.session })}
            />
          </>
        ) : sheet?.kind === "details" ? (
          <SessionDetails session={sheet.session} />
        ) : sheet?.kind === "confirmOne" ? (
          <>
            <SheetTitle
              title="Sessiyani yakunlaysizmi?"
              description={`${describeSession(sheet.session).deviceName} qurilmasidan hisobingizdan chiqiladi. Qayta kirish uchun u yerda yana tizimga kirish kerak bo'ladi.`}
            />
            {actionError ? <SecurityNotice tone="error">{actionError}</SecurityNotice> : null}
            <SecurityButton
              tone="destructive"
              label="Sessiyani yakunlash"
              loading={busy}
              onPress={() => void endOne(sheet.session)}
            />
            <SecurityButton tone="secondary" label="Bekor qilish" disabled={busy} onPress={closeSheet} />
          </>
        ) : sheet?.kind === "confirmAll" ? (
          <>
            <SheetTitle
              title="Barcha boshqa sessiyalar yakunlansinmi?"
              description={`${others.length} ta qurilmadan hisobingizdan chiqiladi. Joriy qurilmangiz faol qoladi.`}
            />
            {actionError ? <SecurityNotice tone="error">{actionError}</SecurityNotice> : null}
            <SecurityButton
              tone="destructive"
              label="Hammasini yakunlash"
              loading={busy}
              onPress={() => void endAllOthers()}
            />
            <SecurityButton tone="secondary" label="Bekor qilish" disabled={busy} onPress={closeSheet} />
          </>
        ) : null}
      </SecuritySheet>
    </View>
  );
}

function SessionRow({
  session,
  onPress,
  onMenu,
}: {
  session: ApiUserSession;
  onPress: () => void;
  onMenu?: () => void;
}) {
  const t = useSecurityTheme();
  const d = describeSession(session);
  const subtitle = [d.osLabel, d.clientLabel].filter(Boolean).join(" · ");
  const meta = session.is_current ? (
    <View style={styles.statusRow}>
      <View style={[styles.dot, { backgroundColor: t.success }]} />
      <AppText variant="metadata" style={{ color: t.success }}>
        Hozirda faol
      </AppText>
    </View>
  ) : (
    <AppText variant="metadata" colorRole="secondary" style={styles.lastSeen}>
      Oxirgi faollik: {formatSessionTime(session.last_seen_at)}
    </AppText>
  );
  return (
    <SecurityRow
      icon={d.icon}
      title={d.deviceName}
      description={subtitle}
      meta={meta}
      onPress={onPress}
      accessibilityHint="Qurilma ma'lumotlarini ochadi"
      trailing={
        onMenu ? (
          <Pressable
            onPress={onMenu}
            hitSlop={8}
            style={styles.menuBtn}
            accessibilityRole="button"
            accessibilityLabel={`${d.deviceName} uchun amallar`}
          >
            <AppIcon name="more" size="settings" color={t.pal.muted} />
          </Pressable>
        ) : undefined
      }
    />
  );
}

function SessionDetails({ session }: { session: ApiUserSession }) {
  const d = describeSession(session);
  const rows: [string, string][] = [
    ["Qurilma", d.deviceName],
    ["Qurilma turi", d.deviceTypeLabel],
    ["Ilova yoki brauzer", d.clientLabel],
  ];
  if (d.osLabel) rows.push(["Operatsion tizim", d.osLabel]);
  if (session.ip_address) rows.push(["IP manzil", session.ip_address]);
  rows.push(["Birinchi kirish", formatSessionTime(session.created_at)]);
  rows.push(["Oxirgi faollik", formatSessionTime(session.last_seen_at)]);
  rows.push(["Holati", session.is_current ? "Joriy sessiya · Hozirda faol" : "Faol"]);
  return (
    <>
      <SheetTitle title="Qurilma ma'lumotlari" />
      <View>
        {rows.map(([label, value], i) => (
          <DetailRow key={label} label={label} value={value} last={i === rows.length - 1} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  content: {
    paddingHorizontal: scale(16),
    paddingTop: verticalScale(4),
    paddingBottom: verticalScale(48),
  },
  block: { marginBottom: verticalScale(24) },
  center: { paddingVertical: verticalScale(48), alignItems: "center" },
  retry: { marginTop: verticalScale(12) },
  empty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 16,
    paddingVertical: verticalScale(24),
    paddingHorizontal: scale(16),
    alignItems: "center",
    gap: verticalScale(8),
  },
  emptyText: { textAlign: "center" },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(6),
    marginTop: verticalScale(4),
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  lastSeen: { marginTop: verticalScale(4) },
  menuBtn: {
    width: 40,
    height: 40,
    marginRight: -scale(8),
    alignItems: "center",
    justifyContent: "center",
  },
});
