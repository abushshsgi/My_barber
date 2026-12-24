import { AppIcon } from "../../../components/ui/AppIcon";
import { DynamicAppIcon as Ionicons } from "../../../components/ui/DynamicAppIcon";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fetchHairScan, type HairScanDetail } from "../../../api/hair-advisor";
import type { MorphIngredientStackParamList } from "../../../navigation/MorphIngredientStack";
import { appFontRegular, appFontSemibold, appFontBold } from "../../../theme/app-font";
import { fontSize, scale, verticalScale } from "../../../utils/responsive";
import { safeTop } from "../../../lib/safe-area";
import { parseHairAnalysisIntel, resolutionBySourceText } from "@mybarber/shared/hair-advisor-intelligence";

type Props = NativeStackScreenProps<MorphIngredientStackParamList, "HairAdvisorIngredients">;

export function HairAdvisor2IngredientsScreen({ navigation, route }: Props) {
  const { scanId } = route.params;
  const insets = useSafeAreaInsets();
  const [payload, setPayload] = useState<HairScanDetail | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    void fetchHairScan(scanId).then(setPayload);
  }, [scanId]);

  const list = useMemo(() => {
    const raw =
      payload?.analysis?.result?.ingredients ??
      payload?.ingredients_confirmed ??
      payload?.ingredients_draft ??
      payload?.care_product?.ingredients ??
      [];
    const needle = q.trim().toLowerCase();
    if (!needle) return raw;
    return raw.filter((i) => i.toLowerCase().includes(needle));
  }, [payload, q]);

  const resolutionMap = resolutionBySourceText(
    parseHairAnalysisIntel((payload?.analysis?.result ?? {}) as Record<string, unknown>).ingredient_resolution,
  );

  return (
    <View style={styles.root}>
      <View style={[styles.head, { paddingTop: safeTop(insets.top, 8) }]}>
        <Pressable onPress={() => navigation.goBack()}>
          <AppIcon name="back" size="header" color="#111" strokeVariant="chevron" />
        </Pressable>
        <Text style={styles.h1}>Mahsulot tarkibi</Text>
        <Text style={styles.sub}>Barcha ingredientlar va ularning vazifalari</Text>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Ingredient qidirish"
          style={styles.search}
        />
      </View>
      <FlatList
        data={list}
        keyExtractor={(item, idx) => `${item}-${idx}`}
        contentContainerStyle={{ paddingHorizontal: scale(20), paddingBottom: 32 }}
        ListEmptyComponent={<Text style={styles.empty}>Mahsulotning to'liq tarkibi hali tasdiqlanmagan.</Text>}
        renderItem={({ item }) => {
          const token = resolutionMap.get(item.trim().toLowerCase());
          return (
          <Pressable
            style={styles.row}
            onPress={() => navigation.navigate("HairAdvisorIngredientDetail", { scanId, inci: item })}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <Text style={styles.inci}>{item}</Text>
                {token?.resolution === "known" ? (
                  <Text style={styles.badgeKnown}>Bazada</Text>
                ) : token?.resolution === "unknown" ? (
                  <Text style={styles.badgeUnknown}>Noma'lum</Text>
                ) : null}
              </View>
            </View>
            <AppIcon name="chevron" size="chevron" color="#71717A" strokeVariant="chevron" />
          </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  head: { paddingHorizontal: scale(20), marginBottom: verticalScale(8) },
  h1: { ...appFontBold, fontSize: fontSize(26), marginTop: 8 },
  sub: { ...appFontRegular, color: "#71717A", marginTop: 4, marginBottom: 12 },
  search: {
    ...appFontRegular,
    backgroundColor: "#F7F7F8",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8E8EB",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E8E8EB",
    paddingVertical: 14,
  },
  inci: { ...appFontSemibold, fontSize: fontSize(15), },
  badgeKnown: {
    ...appFontBold,
    fontSize: fontSize(10),
    color: "#166534",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeUnknown: {
    ...appFontBold,
    fontSize: fontSize(10),
    color: "#92400E",
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  empty: { ...appFontRegular, color: "#71717A", textAlign: "center", marginTop: 32 },
});