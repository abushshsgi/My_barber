import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";

/** Shrink data URLs before AI upload (native + web). */
export async function resizeDataUrlForApi(
  image: string,
  maxEdge: number,
  quality: number,
): Promise<string> {
  if (!image.startsWith("data:")) return image;

  if (Platform.OS !== "web") {
    return resizeDataUrlNative(image, maxEdge, quality);
  }
  return resizeDataUrlWeb(image, maxEdge, quality);
}

async function resizeDataUrlNative(
  image: string,
  maxEdge: number,
  quality: number,
): Promise<string> {
  try {
    const comma = image.indexOf(",");
    if (comma < 0) return image;
    const meta = image.slice(0, comma);
    const mimeMatch = /^data:([^;]+)/i.exec(meta);
    const mime = mimeMatch?.[1] || "image/jpeg";
    const base64 = image.slice(comma + 1);
    const ext = mime.includes("png") ? "png" : "jpg";
    const path = `${FileSystem.cacheDirectory}mysaloon-resize-${Date.now()}.${ext}`;
    await FileSystem.writeAsStringAsync(path, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const probe = await manipulateAsync(path, [], { compress: 1, format: SaveFormat.JPEG });
    const maxSide = Math.max(probe.width, probe.height);
    if (maxSide <= maxEdge) {
      try {
        await FileSystem.deleteAsync(path, { idempotent: true });
        await FileSystem.deleteAsync(probe.uri, { idempotent: true });
      } catch {
        /* ignore */
      }
      return image;
    }
    const scale = maxEdge / maxSide;
    const w = Math.max(1, Math.round(probe.width * scale));
    const h = Math.max(1, Math.round(probe.height * scale));
    const out = await manipulateAsync(path, [{ resize: { width: w, height: h } }], {
      compress: quality,
      format: SaveFormat.JPEG,
      base64: true,
    });
    try {
      await FileSystem.deleteAsync(path, { idempotent: true });
      await FileSystem.deleteAsync(probe.uri, { idempotent: true });
      if (out.uri !== probe.uri) await FileSystem.deleteAsync(out.uri, { idempotent: true });
    } catch {
      /* ignore */
    }
    if (out.base64) return `data:image/jpeg;base64,${out.base64}`;
    return image;
  } catch {
    return image;
  }
}

async function resizeDataUrlWeb(image: string, maxEdge: number, quality: number): Promise<string> {
  if (typeof document === "undefined") return image;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode"));
      el.src = image;
    });
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    if (scale >= 0.98) return image;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return image;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return image;
  }
}