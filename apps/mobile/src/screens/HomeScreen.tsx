import { memo, useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TAB_DOCK_CLEARANCE } from "../hooks/useHideTabBar";
import type { HomeCategoryKey, HomeListing } from "../api/types";
import { ComingSoonSalons } from "../components/ComingSoonSalons";
import { MysaloonBlockedMessage } from "../components/MysaloonBlockedMessage";
import { HomeBanner } from "../components/home/HomeBanner";
import { HomeCategories } from "../components/home/HomeCategories";
import { HomeHeader } from "../components/home/HomeHeader";
import { ListingCard } from "../components/home/ListingCard";
import { SectionHeader } from "../components/home/SectionHeader";
import { useHomeCatalog } from "../hooks/useHomeCatalog";
import { useShellNavigation } from "../lib/shell-nav";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { CARD_GAP, H_PAD, useHomeLayout } from "../theme/layout";
import { useShellTheme, type ShellTheme } from "../lib/useShellTheme";
import { typographyStyle } from "../theme/typography";
import {
  fontSize,
  moderateScale,
  radius,
  scale,
  spacing,
  verticalScale,
} from "../utils/responsive";

type Props = {
  onOpenMap?: () => void;
  onOpenExplore?: () => void;
};

const MemoCard = memo(ListingCard);

export function HomeScreen({ onOpenMap, onOpenExplore }: Props) {
  const { t } = useTranslation();
  const pal = useShellTheme();
  const styles = useMemo(
    () => createHomeStyles(pal),
    [pal.bg, pal.fg, pal.muted, pal.card, pal.onAccent],
  );
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { goMorph } = useShellNavigation();
  const { cardW, cardImageW, fs } = useHomeLayout();
  const { topSalons, topBarbers, locationLabel, loading, error, refresh } = useHomeCatalog();
  const catalogEmpty = !loading && topSalons.length === 0 && topBarbers.length === 0;
  const [category, setCategory] = useState<HomeCategoryKey>("all");
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const openMap = onOpenMap ?? (() => navigation.navigate("Map" as never));
  const openExplore = onOpenExplore ?? (() => navigation.navigate("Explore" as never));

  const openListing = useCallback(
    (item: HomeListing) => {
      if (item.id.startsWith("barber-")) return;
      navigation.navigate("SalonDetail", {
        salonId: item.id,
        distanceKm: item.distanceKm,
      });
    },
    [navigation],
  );

  const filteredSalons = useMemo(() => {
    if (category === "all") return topSalons;
    const needle =
      category === "beauty" ? "Go'zallik" : category === "nails" ? "Manikyur" : "Barber";
    const matched = topSalons.filter((s) => s.categoryLabel === needle);
    return matched.length > 0 ? matched : topSalons;
  }, [category, topSalons]);

  const toggleFav = useCallback((id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const snap = cardW + CARD_GAP;

  const renderSalon = useCallback(
    ({ item }: { item: HomeListing }) => (
      <MemoCard
        item={item}
        cardWidth={cardW}
        imageWidth={cardImageW}
        favorited={Boolean(favorites[item.id])}
        onToggleFavorite={() => toggleFav(item.id)}
        onPress={() => openListing(item)}
      />
    ),
    [cardW, cardImageW, favorites, toggleFav, openListing],
  );

  const renderBarber = useCallback(
    ({ item }: { item: HomeListing }) => (
      <MemoCard
        item={item}
        cardWidth={cardW}
        imageWidth={cardImageW}
        favorited={Boolean(favorites[item.id])}
        onToggleFavorite={() => toggleFav(item.id)}
        onPress={() => openListing(item)}
      />
    ),
    [cardW, cardImageW, favorites, toggleFav, openListing],
  );

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: pal.bg,
        },
      ]}
    >
      <View style={{ height: insets.top, backgroundColor: pal.bg }} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refresh} tintColor={pal.fg} />
        }
      >
        <HomeHeader locationLabel={locationLabel} onPressMap={openMap} />

        {catalogEmpty ? (
          <MysaloonBlockedMessage />
        ) : (
          <>
            <HomeBanner
              onPressSlide={(id) => {
                if (id === "care") {
                  goMorph(navigation as never, "MorphCare");
                  return;
                }
                goMorph(navigation as never, "MorphTryOn");
              }}
            />
            <HomeCategories active={category} onChange={setCategory} />
          </>
        )}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={[styles.errorText, { fontSize: fs(12) }]}>{error}</Text>
            <Pressable onPress={refresh} style={styles.retry}>
              <Text style={styles.retryText}>{t("common.retry")}</Text>
            </Pressable>
          </View>
        ) : null}

        {loading && topSalons.length === 0 ? (
          <View style={styles.loader}>
            <ActivityIndicator color={pal.fg} />
          </View>
        ) : null}

        {filteredSalons.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={t("home.topSalons")} onPressLink={openExplore} />
            <FlatList
              data={filteredSalons}
              horizontal
              keyExtractor={(item) => item.id}
              renderItem={renderSalon}
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={snap}
              snapToAlignment="start"
              contentContainerStyle={styles.hRow}
              initialNumToRender={4}
              windowSize={5}
              maxToRenderPerBatch={4}
              getItemLayout={(_, index) => ({
                length: snap,
                offset: snap * index,
                index,
              })}
            />
          </View>
        ) : null}

        {topBarbers.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title={t("home.topBarbers")} onPressLink={openMap} />
            <FlatList
              data={topBarbers}
              horizontal
              keyExtractor={(item) => item.id}
              renderItem={renderBarber}
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={snap}
              snapToAlignment="start"
              contentContainerStyle={styles.hRow}
              initialNumToRender={4}
              windowSize={5}
              maxToRenderPerBatch={4}
              getItemLayout={(_, index) => ({
                length: snap,
                offset: snap * index,
                index,
              })}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function createHomeStyles(pal: ShellTheme) {
  return StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: pal.bg,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  section: {
    flexShrink: 1,
    minHeight: 0,
  },
  hRow: {
    gap: CARD_GAP,
    paddingHorizontal: H_PAD,
    paddingBottom: verticalScale(2),
  },
  loader: {
    paddingVertical: spacing.xl,
    alignItems: "center",
  },
  errorBox: {
    marginHorizontal: scale(16),
    padding: moderateScale(12),
    borderRadius: radius.sm,
    backgroundColor: pal.card,
    gap: spacing.xs,
  },
  errorText: {
    color: pal.muted,
  },
  retry: {
    alignSelf: "flex-start",
    backgroundColor: pal.fg,
    borderRadius: radius.pill,
    paddingHorizontal: scale(12),
    paddingVertical: spacing.xs,
  },
  retryText: {
    ...typographyStyle("button", fontSize),
    color: pal.onAccent,
  },
  });
}
