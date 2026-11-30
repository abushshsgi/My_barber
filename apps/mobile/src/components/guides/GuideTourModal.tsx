import { useEffect, useMemo, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { fetchMobileGuideDetail, fetchMobileGuides } from "../../lib/product-guides";
import { getAccessToken } from "../../auth/storage";

type Props = {
  route: string;
  visible: boolean;
  onClose: () => void;
  locale?: string;
};

type StepRow = { title: string; body: string; step_kind?: string };

export function GuideTourModal({ route, visible, onClose, locale = "uz" }: Props) {
  const [title, setTitle] = useState("");
  const [steps, setSteps] = useState<StepRow[]>([]);
  const [index, setIndex] = useState(0);
  const pulse = useMemo(() => new Animated.Value(1), []);

  useEffect(() => {
    if (!visible) return;
    setIndex(0);
    void (async () => {
      const token = await getAccessToken();
      const rows = await fetchMobileGuides(route, locale, token ?? undefined);
      const first = rows[0];
      if (!first) return;
      const detail = await fetchMobileGuideDetail(first.stable_id, locale);
      if (!detail) {
        setTitle(first.title);
        setSteps([{ title: first.title, body: first.description }]);
        return;
      }
      setTitle(detail.title);
      setSteps(detail.steps?.length ? detail.steps : [{ title: detail.title, body: first.description }]);
    })();
  }, [visible, route, locale]);

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.03, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, visible]);

  const step = steps[index];
  const isLast = index >= steps.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, { transform: [{ scale: pulse }] }]} accessibilityRole="alert">
          <Text style={styles.kicker}>MySaloon tour · {index + 1}/{Math.max(steps.length, 1)}</Text>
          <Text style={styles.title}>{step?.title || title || "Qo'llanma"}</Text>
          <Text style={styles.body}>{step?.body || "Ushbu ekran uchun qisqa yo'riqnoma."}</Text>
          <View style={styles.dots}>
            {steps.map((_, i) => (
              <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
            ))}
          </View>
          <View style={styles.actions}>
            <Pressable style={styles.btnGhost} onPress={onClose} accessibilityRole="button">
              <Text style={styles.btnGhostText}>Skip</Text>
            </Pressable>
            <Pressable
              style={styles.btn}
              onPress={() => {
                if (isLast) onClose();
                else setIndex((v) => v + 1);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.btnText}>{isLast ? "Tushundim" : "Keyingi"}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end", padding: 16 },
  card: { borderRadius: 20, backgroundColor: "#111", padding: 16, marginBottom: 24 },
  kicker: { color: "#999", fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  title: { color: "#fff", fontSize: 18, fontWeight: "700", marginTop: 8 },
  body: { color: "#ccc", fontSize: 14, marginTop: 8, lineHeight: 20 },
  dots: { flexDirection: "row", gap: 6, marginTop: 14 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#444" },
  dotOn: { backgroundColor: "#fff", width: 16 },
  actions: { flexDirection: "row", gap: 10, marginTop: 16 },
  btnGhost: { flex: 1, borderRadius: 999, paddingVertical: 12, alignItems: "center", borderWidth: 1, borderColor: "#333" },
  btnGhostText: { color: "#aaa", fontWeight: "600" },
  btn: { flex: 1, backgroundColor: "#fff", borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  btnText: { color: "#111", fontWeight: "700" },
});