import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { NativeStackScrollBody } from "../ui/NativeStackScrollBody";
import { useTranslation } from "react-i18next";
import { NativeHeader } from "../ui/NativeHeader";
import { getTermsOfUse } from "../../content/terms-of-use";
import { colors } from "../../theme/colors";
import { fontSize, moderateScale, scale, verticalScale } from "../../utils/responsive";

type Props = { onBack: () => void };

export function TermsOfUseView({ onBack }: Props) {
  const { i18n } = useTranslation();
  const doc = getTermsOfUse(i18n.language);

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
  root: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: moderateScale(20),
    paddingBottom: verticalScale(40),
  },
  updated: {
    fontSize: fontSize(13),
    color: colors.muted,
    marginBottom: verticalScale(20),
  },
  intro: {
    fontSize: fontSize(15),
    lineHeight: fontSize(23),
    color: colors.muted,
    marginBottom: verticalScale(24),
  },
  section: {
    marginBottom: verticalScale(28),
  },
  sectionTitle: {
    fontSize: fontSize(18),
    letterSpacing: -0.4,
    color: colors.fg,
    marginBottom: verticalScale(12),
  },
  body: {
    fontSize: fontSize(15),
    lineHeight: fontSize(23),
    color: colors.muted,
    marginBottom: verticalScale(8),
  },
  bullet: {
    fontSize: fontSize(15),
    lineHeight: fontSize(23),
    color: colors.fg,
    paddingLeft: scale(8),
    marginBottom: verticalScale(4),
  },
  contact: {
    marginTop: verticalScale(8),
  },
  email: {
    fontSize: fontSize(16),
    fontWeight: "700",
    color: colors.fg,
    textDecorationLine: "underline",
  },
  link: {
    fontSize: fontSize(15),
    color: colors.fg,
    textDecorationLine: "underline",
  },
});
