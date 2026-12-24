import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { NativeStackScrollBody } from "../ui/NativeStackScrollBody";
import { useTranslation } from "react-i18next";
import { NativeHeader } from "../ui/NativeHeader";
import { getPrivacyPolicy } from "../../content/privacy-policy";
import { colors } from "../../theme/colors";
import { INTER_FONT } from "../../theme/app-font";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = { onBack: () => void };

export function PrivacyPolicyView({ onBack }: Props) {
  const { i18n } = useTranslation();
  const doc = getPrivacyPolicy(i18n.language);

  return (
    <View style={styles.root}>
      <NativeHeader title={doc.title} onBack={onBack} />
      <NativeStackScrollBody contentContainerStyle={styles.content}>
        <Text style={styles.updated}>{doc.updated}</Text>
        <Text style={styles.intro}>{doc.intro}</Text>
        {doc.sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.body ? <Text style={styles.body}>{section.body}</Text> : null}
            {section.bullets?.map((item) => (
              <Text key={item} style={styles.bullet}>
                {item}
              </Text>
            ))}
            {section.link ? (
              <Pressable onPress={() => section.link && void Linking.openURL(section.link)}>
                <Text style={styles.link}>{section.link}</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        <Pressable
          style={styles.contact}
          onPress={() => void Linking.openURL(`mailto:${doc.contactEmail}`)}
        >
          <Text style={styles.email}>{doc.contactEmail}</Text>
        </Pressable>
        {doc.externalLink ? (
          <Pressable
            style={styles.contact}
            onPress={() => doc.externalLink && void Linking.openURL(doc.externalLink)}
          >
            <Text style={styles.link}>{doc.externalLink}</Text>
          </Pressable>
        ) : null}
      </NativeStackScrollBody>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    backgroundColor: colors.bg,
    ...(Platform.OS === "web"
      ? { height: "100%" as never, maxHeight: "100vh" as never, overflow: "hidden" as never }
      : null),
  },
  content: {
    paddingHorizontal: moderateScale(20),
    paddingTop: verticalScale(16),
    paddingBottom: verticalScale(48),
  },
  updated: {
    fontFamily: INTER_FONT[500],
    fontSize: fontSize(12.5),
    lineHeight: fontSize(18),
    letterSpacing: 0.1,
    color: colors.muted,
    marginBottom: verticalScale(16),
  },
  intro: {
    fontFamily: INTER_FONT[400],
    fontSize: fontSize(14.5),
    lineHeight: fontSize(23),
    color: "#3F3F46",
    marginBottom: verticalScale(24),
  },
  section: {
    marginBottom: verticalScale(24),
  },
  sectionTitle: {
    fontFamily: INTER_FONT[700],
    fontSize: fontSize(16.5),
    lineHeight: fontSize(23),
    letterSpacing: -0.3,
    color: colors.fg,
    marginBottom: verticalScale(10),
  },
  body: {
    fontFamily: INTER_FONT[400],
    fontSize: fontSize(14.5),
    lineHeight: fontSize(23),
    color: "#3F3F46",
    marginBottom: verticalScale(8),
  },
  bullet: {
    fontFamily: INTER_FONT[400],
    fontSize: fontSize(14),
    lineHeight: fontSize(22),
    color: colors.fg,
    paddingLeft: scale(10),
    marginBottom: verticalScale(6),
  },
  contact: {
    marginTop: verticalScale(10),
  },
  email: {
    fontFamily: INTER_FONT[600],
    fontSize: fontSize(15),
    lineHeight: fontSize(22),
    color: colors.fg,
    textDecorationLine: "underline",
  },
  link: {
    fontFamily: INTER_FONT[500],
    fontSize: fontSize(14.5),
    lineHeight: fontSize(22),
    color: colors.fg,
    textDecorationLine: "underline",
  },
});
