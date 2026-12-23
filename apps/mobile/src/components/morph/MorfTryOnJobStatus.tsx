import { AppIcon } from "../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../ui/DynamicAppIcon";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { tryOnPhaseCopy } from "@mybarber/shared/morf-tryon-job";
import type { AiStyleTryOnJobResponse } from "../../api/ai";
import { appFontRegular, appFontBold } from "../../theme/app-font";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = {
  job: AiStyleTryOnJobResponse | null | undefined;
  busy?: boolean;
  onCancel?: () => void;
  onRetry?: () => void;
  compact?: boolean;
};

export function MorfTryOnJobStatus({ job, busy, onCancel, onRetry, compact }: Props) {
  const { t } = useTranslation();
  if (!job) return null;
  const terminal = job.status === "completed" || job.status === "cancelled";
  if (terminal && job.status === "completed") return null;

  const copy = tryOnPhaseCopy(job);
  const showRetry =
    Boolean(onRetry) && (job.status === "failed" || job.retryable) && job.status !== "cancelled";
  const showCancel =
    Boolean(onCancel) &&
    !showRetry &&
    (job.status === "queued" ||
      job.status === "pending" ||
      job.status === "processing" ||
      job.status === "retrying");

  return (
    <View
      style={[styles.card, compact && styles.cardCompact]}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.row}>
        {!showRetry ? <ActivityIndicator size="small" color="#8B5CF6" style={styles.spin} /> : null}
        <View style={styles.copy}>
          <Text style={[styles.title, compact && styles.titleCompact]}>{copy.title}</Text>
          {copy.hint ? <Text style={styles.hint}>{copy.hint}</Text> : null}
          {job.status === "failed" && job.detail ? (
            <Text style={styles.failDetail}>{job.detail}</Text>
          ) : null}
        </View>
      </View>
      {showCancel || showRetry ? (
        <View style={styles.actions}>
          {showCancel ? (
            <Pressable
              style={[styles.btn, styles.btnOutline]}
              disabled={busy}
              onPress={onCancel}
              accessibilityRole="button"
            >
              <AppIcon name="close" size="button" color="#111" strokeVariant="ui" />
              <Text style={styles.btnOutlineText}>{t("common.cancel", { defaultValue: "Bekor qilish" })}</Text>
            </Pressable>
          ) : null}
          {showRetry ? (
            <Pressable
              style={[styles.btn, styles.btnPrimary]}
              disabled={busy}
              onPress={onRetry}
              accessibilityRole="button"
            >
              <AppIcon name="refresh" size="chevron" color="#fff" strokeVariant="ui" />
              <Text style={styles.btnPrimaryText}>
                {t("morph.tryOnRetry", { defaultValue: "Qayta urinish" })}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: moderateScale(16),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E4E4E7",
    backgroundColor: "#FAFAFA",
    paddingHorizontal: scale(12),
    paddingVertical: verticalScale(10),
    gap: verticalScale(8),
  },
  cardCompact: {
    paddingHorizontal: scale(10),
    paddingVertical: verticalScale(8),
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: scale(8) },
  spin: { marginTop: 2 },
  copy: { flex: 1, minWidth: 0 },
  title: { ...appFontBold, fontSize: fontSize(13), color: "#111" },
  titleCompact: { fontSize: fontSize(11) },
  hint: { ...appFontRegular, marginTop: 2, fontSize: fontSize(11), color: "#71717A" },
  failDetail: { ...appFontRegular, marginTop: 2, fontSize: fontSize(11), color: "#DC2626" },
  actions: { flexDirection: "row", gap: scale(8) },
  btn: {
    flex: 1,
    minHeight: verticalScale(36),
    borderRadius: moderateScale(12),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  btnOutline: {
    borderWidth: 1,
    borderColor: "#E4E4E7",
    backgroundColor: "#fff",
  },
  btnOutlineText: { ...appFontBold, fontSize: fontSize(11), color: "#111" },
  btnPrimary: { backgroundColor: "#111" },
  btnPrimaryText: { ...appFontBold, fontSize: fontSize(11), color: "#fff" },
});