import { AppIcon } from "../../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../../components/ui/DynamicAppIcon";
import { Image } from "expo-image";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  confirmHairScanProduct,
  fetchHairScan,
  type HairScanDetail,
} from "../../../api/hair-advisor";
import { resolveMediaUrl } from "../../../api/media";
import { Skeleton } from "../../../components/ui/Skeleton";
import { recognitionMessageFromMeta } from "../../../lib/hair-advisor-recognition-feedback";
import { resolveScanToAnalysis } from "../../../lib/hair-advisor-2/scan-flow";
import type { MorphIngredientStackParamList } from "../../../navigation/MorphIngredientStack";
import { appFontRegular, appFontSemibold, appFontBold } from "../../../theme/app-font";
import { fontSize, moderateScale, scale, verticalScale } from "../../../utils/responsive";
import { safeBottom, safeTop } from "../../../lib/safe-area";

type Props = NativeStackScreenProps<MorphIngredientStackParamList, "HairAdvisorProductPick">;

export function HairAdvisor2ProductPickScreen({ navigation, route }: Props) {
  const { scanId } = route.params;
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [scan, setScan] = useState<HairScanDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setScan(await fetchHairScan(scanId));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setLoading(false);
    }
  }, [scanId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const candidates = scan?.product_candidates ?? [];
  const ocrBrand = scan?.recognition_meta?.ocr_brand;
  const ocrName = scan?.recognition_meta?.ocr_product_name;
  const title =
    recognitionMessageFromMeta(scan?.recognition_meta as Record<string, unknown> | undefined) ||
    t("scanner.pickTitle", { defaultValue: "Mahsulotni tasdiqlang" });

  const onPick = async (careProductId: number) => {
    setBusyId(careProductId);
    try {
      const updated = await confirmHairScanProduct(scanId, careProductId);
      const resolved = await resolveScanToAnalysis(updated);
      if ("needIngredients" in resolved) {
        navigation.replace("HairAdvisorRecover", { scanId });
        return;
      }
      navigation.replace("HairAdvisorResult", { scanId: resolved.scan.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadRoot, { paddingTop: safeTop(insets.top, 16) }]}>
        <Skeleton height={verticalScale(28)} width="60%" />
        <Skeleton height={verticalScale(88)} radius={moderateScale(20)} style={{ marginTop: 16 }} />
        <Skeleton height={verticalScale(88)} radius={moderateScale(20)} style={{ marginTop: 12 }} />
        <ActivityIndicator color="#8B5CF6" style={{ marginTop: 24 }} />
      </View>
    );
  }

  if (!candidates.length) {
    return (
      <View style={[styles.emptyRoot, { paddingTop: safeTop(insets.top, 24) }]}>
        <Text style={styles.h1}>{t("scanner.pickEmpty", { defaultValue: "Mahsulot topilmadi" })}</Text>
        <Text style={styles.sub}>
          {t("scanner.pickEmptyHint", {
            defaultValue: "Ishonchli nomzod yo‘q. Qayta skanerlang.",
          })}
        </Text>
        <Pressable style={styles.cta} onPress={() => navigation.navigate("IngredientScan")}>
          <Text style={styles.ctaText}>{t("scanner.rescan", { defaultValue: "Qayta skanerlash" })}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: safeTop(insets.top, 8) }]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel={t("common.back")}>
          <AppIcon name="back" size="header" color="#111" strokeVariant="ui" />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.h1}>{title}</Text>
          {ocrBrand || ocrName ? (
            <Text style={styles.ocr}>
              AI: {[ocrBrand, ocrName].filter(Boolean).join(" · ")}
            </Text>
          ) : null}
        </View>
      </View>

      <Text style={styles.lead}>
        {t("scanner.pickLead", {
          defaultValue:
            "Bir nechta mos keluvchi mahsulot topildi. To‘g‘risini tanlang — faqat katalogdagi yozuvlar.",
        })}
      </Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: scale(16),
          paddingBottom: safeBottom(insets.bottom, 24),
          gap: verticalScale(12),
        }}
      >
        {candidates.map((p) => (
          <Pressable
            key={p.id}
            style={[styles.card, busyId === p.id && styles.cardBusy]}
            disabled={busyId !== null}
            onPress={() => void onPick(p.id)}
          >
            {p.image_url ? (
              <Image
                source={{ uri: resolveMediaUrl(p.image_url) || p.image_url }}
                style={styles.thumb}
                contentFit="contain"
              />
            ) : (
              <View style={[styles.thumb, styles.thumbPlaceholder]}>
                <AppIcon name="cube" size="feature" color="#A1A1AA" strokeVariant="ui" />
              </View>
            )}
            <View style={styles.cardCopy}>
              <Text style={styles.brand}>{p.brand}</Text>
              <Text style={styles.name} numberOfLines={2}>
                {p.name}
              </Text>
              {p.is_verified ? (
                <View style={styles.verifiedRow}>
                  <AppIcon name="shield" size="inline" color="#16A34A" strokeVariant="ui" />
                  <Text style={styles.verified}>{t("scanner.verified", { defaultValue: "Tasdiqlangan" })}</Text>
                </View>
              ) : null}
            </View>
            {busyId === p.id ? <ActivityIndicator color="#8B5CF6" /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FAFAFA" },
  loadRoot: { flex: 1, backgroundColor: "#FAFAFA", paddingHorizontal: scale(20) },
  emptyRoot: { flex: 1, backgroundColor: "#fff", paddingHorizontal: scale(24), alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: scale(8),
    paddingHorizontal: scale(12),
    paddingBottom: verticalScale(8),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ECECEC",
    backgroundColor: "#fff",
  },
  headerCopy: { flex: 1 },
  h1: { ...appFontBold, fontSize: fontSize(18), color: "#111" },
  ocr: { ...appFontRegular, fontSize: fontSize(11), color: "#71717A", marginTop: 4 },
  lead: {
    ...appFontRegular,
    fontSize: fontSize(14),
    lineHeight: fontSize(20),
    color: "#52525B",
    paddingHorizontal: scale(20),
    paddingVertical: verticalScale(14),
  },
  sub: { ...appFontRegular, textAlign: "center", color: "#71717A", marginTop: 8 },
  error: { ...appFontRegular, color: "#DC2626", textAlign: "center", marginBottom: 8 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: scale(12),
    backgroundColor: "#fff",
    borderRadius: moderateScale(20),
    padding: scale(14),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E8E8EB",
  },
  cardBusy: { borderColor: "#8B5CF6", borderWidth: 2 },
  thumb: {
    width: scale(72),
    height: scale(72),
    borderRadius: moderateScale(12),
    backgroundColor: "#F4F4F5",
  },
  thumbPlaceholder: { alignItems: "center", justifyContent: "center" },
  cardCopy: { flex: 1, minWidth: 0 },
  brand: { ...appFontSemibold, fontSize: fontSize(11), color: "#71717A" },
  name: { ...appFontBold, fontSize: fontSize(15), color: "#111", marginTop: 2 },
  verifiedRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 },
  verified: { ...appFontSemibold, fontSize: fontSize(11), color: "#16A34A", },
  cta: {
    marginTop: verticalScale(24),
    backgroundColor: "#111",
    paddingHorizontal: scale(24),
    paddingVertical: verticalScale(14),
    borderRadius: moderateScale(16),
  },
  ctaText: { ...appFontBold, color: "#fff", },
});