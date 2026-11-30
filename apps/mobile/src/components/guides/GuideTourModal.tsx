import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { fetchMobileGuides } from "../../lib/product-guides";
import { getAccessToken } from "../../auth/storage";

type Props = {
  route: string;
  visible: boolean;
  onClose: () => void;
};

export function GuideTourModal({ route, visible, onClose }: Props) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    if (!visible) return;
    void (async () => {
      const token = await getAccessToken();
      const rows = await fetchMobileGuides(route, "uz", token ?? undefined);
      const first = rows[0];
      if (!first) return;
      setTitle(first.title);
      setBody(first.description);
    })();
  }, [visible, route]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.kicker}>MySaloon tour</Text>
          <Text style={styles.title}>{title || "Qo'llanma"}</Text>
          <Text style={styles.body}>{body || "Ushbu ekran uchun qisqa yo'riqnoma."}</Text>
          <Pressable style={styles.btn} onPress={onClose} accessibilityRole="button">
            <Text style={styles.btnText}>Tushundim</Text>
          </Pressable>
        </View>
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
  btn: { marginTop: 16, backgroundColor: "#fff", borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  btnText: { color: "#111", fontWeight: "700" },
});