import { parseReleaseNotesBody } from "@mybarber/shared/release-notes";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useAboutTheme, type AboutTheme } from "../../../lib/about-theme";
import { interFontFamilyForWeight } from "../../../theme/app-font";
import { typographyStyle } from "../../../theme/typography";
import { scale, verticalScale } from "../../../utils/responsive";

export function ReleaseNotesContent({
  title,
  body,
  version,
  publishedAt,
  locale,
}: {
  title: string;
  body: string;
  version?: string;
  publishedAt?: string | null;
  locale: string;
}) {
  const { t } = useTranslation();
  const theme = useAboutTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const parsed = useMemo(() => parseReleaseNotesBody(body), [body]);
  const dateLabel = publishedAt
    ? new Date(publishedAt).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" })
    : null;

  return (
    <View style={styles.wrap}>
      {version ? <Text style={styles.version}>v{version}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
      {parsed.intro ? <Text style={styles.body}>{parsed.intro}</Text> : null}
      {(["features", "improvements", "fixes"] as const).map((key) => {
        const items = parsed.sections[key];
        if (!items?.length) return null;
        return (
          <View key={key} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t(
                key === "features"
                  ? "about.sectionFeatures"
                  : key === "improvements"
                    ? "about.sectionImprovements"
                    : "about.sectionFixes",
              )}
            </Text>
            {items.map((item) => (
              <Text key={item} style={styles.bullet}>
                {"• "}
                {item}
              </Text>
            ))}
          </View>
        );
      })}
      {!parsed.intro && !parsed.sections.features && !parsed.sections.improvements && !parsed.sections.fixes ? (
        <Text style={styles.body}>{body}</Text>
      ) : null}
    </View>
  );
}

function createStyles(theme: AboutTheme) {
  const secondary = typographyStyle("secondary");
  const heading = typographyStyle("heading");
  const body = typographyStyle("body");
  const sectionLabel = typographyStyle("sectionLabel");

  return StyleSheet.create({
    wrap: {
      paddingHorizontal: scale(22),
      paddingTop: verticalScale(8),
    },
    version: {
      ...secondary,
      color: theme.muted,
    },
    title: {
      ...heading,
      marginTop: verticalScale(6),
      color: theme.fg,
    },
    date: {
      ...secondary,
      marginTop: verticalScale(6),
      color: theme.muted,
    },
    body: {
      ...body,
      marginTop: verticalScale(16),
      color: theme.fg,
    },
    section: {
      marginTop: verticalScale(20),
    },
    sectionTitle: {
      ...sectionLabel,
      fontFamily: interFontFamilyForWeight(600),
      letterSpacing: 0.3,
      textTransform: "uppercase",
      color: theme.muted,
      marginBottom: verticalScale(8),
    },
    bullet: {
      ...body,
      color: theme.fg,
      marginBottom: verticalScale(6),
    },
  });
}