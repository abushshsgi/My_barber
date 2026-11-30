import type { FaceShapeKey, HairTypeKey } from "@/components/ai-style/ai-style-shared";
import {
  getActiveUserId,
  loadFaceProfileHistory,
  syncFaceProfileHistoryCache,
  upsertFaceProfileHistoryEntry,
  type FaceProfileHistoryEntry,
} from "@/lib/face-profile";
import type { ExplorePersonaId } from "@/lib/explore-personas";
import { resolveMediaUrl, toShareImageSource } from "@/lib/media-url";
import { throwFromMorphApiError } from "@/lib/morph-plan-limit";
import { shouldPersistLooksToServer } from "@/lib/morf-ai-prefs";
import { prepareStudioImagePayload } from "@/lib/selfie-image";
import { apiFetch, apiJson } from "./client";

export type AiStyleSuggestionApi = {
  id: string;
  title: string;
  match: number;
  reason_uz: string;
  category: string;
  seed: string;
  image_url: string;
  salon_id: number | null;
  salon_name: string | null;
  barber_name: string | null;
};

export type AiStyleAnalyzeResponse = {
  face_shape: "oval" | "round" | "square";
  hair_type: "short" | "medium" | "long";
  hair_color?: string;
  hair_texture?: string;
  beard?: string;
  face_confidence?: number;
  hair_type_confidence?: number;
  hair_color_confidence?: number;
  summary_uz: string;
  detected_gender?: "male" | "female" | "unclear";
  suggestions: AiStyleSuggestionApi[];
};

export type AiFaceCheckResponse = {
  has_face: boolean;
  detail?: string;
};

export async function checkAiStyleFace(image: string): Promise<AiFaceCheckResponse> {
  const res = await apiFetch("/api/v1/ai/face-check/", {
    method: "POST",
    body: JSON.stringify({ image }),
  });
  const body = (await res.json().catch(() => null)) as
    AiFaceCheckResponse | { detail?: string } | null;
  if (!res.ok) {
    const detail =
      body && typeof body === "object" && typeof body.detail === "string"
        ? body.detail
        : "Iltimos, yuz shakli rasmini yuklang.";
    throw new Error(detail);
  }
  return (body ?? { has_face: false }) as AiFaceCheckResponse;
}

export type AiFaceHint = {
  shape: "oval" | "round" | "square";
  width_to_height?: number;
  jaw_to_forehead?: number;
  source?: "camera_scan" | "ai_analysis";
};

export async function analyzeAiStyle(
  image: string,
  audience: "men" | "women" | "unisex",
  faceHint?: AiFaceHint | null,
  personaId?: ExplorePersonaId,
): Promise<AiStyleAnalyzeResponse> {
  return apiJson<AiStyleAnalyzeResponse>("/api/v1/ai/style-analyze/", {
    method: "POST",
    body: JSON.stringify({
      image,
      audience,
      face_hint: faceHint ?? undefined,
      persona: personaId,
    }),
  });
}

export type TryOnViewId = "front" | "left" | "right" | "back";

export type AiStyleTryOnResponse = {
  preview_image: string;
  style_id: string;
  style_title: string;
  views?: Partial<Record<TryOnViewId, string>>;
};

export type AiStyleTryOnJobResponse = {
  job_id: string;
  status: "queued" | "pending" | "processing" | "retrying" | "completed" | "failed" | "cancelled";
  phase?:
    "waiting" | "processing" | "generating" | "delayed" | "completed" | "failed" | "cancelled";
  message?: string;
  retryable?: boolean;
  style_id: string;
  style_title: string;
  preview_image?: string;
  views?: Partial<Record<TryOnViewId, string>>;
  detail?: string;
  queue_position?: number;
};

function presentTryOnImage(value: string | undefined): string {
  if (!value) return "";
  return resolveMediaUrl(value) || value;
}

function presentTryOnResult<
  T extends { preview_image: string; views?: Partial<Record<TryOnViewId, string>> },
>(body: T): T {
  const views = body.views
    ? (Object.fromEntries(
        Object.entries(body.views).map(([key, value]) => [
          key,
          value ? presentTryOnImage(value) : value,
        ]),
      ) as T["views"])
    : body.views;
  return {
    ...body,
    preview_image: presentTryOnImage(body.preview_image),
    views,
  };
}

const TRYON_POLL_MS = 350;
/** Runware FLUX + fallback + queue retries; fail visibly before ~8 minutes. */
const TRYON_POLL_TIMEOUT_MS = 480_000;
const MULTIVIEW_POLL_TIMEOUT_MS = 720_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function decodeTryOnImage(url: string): Promise<string> {
  if (typeof window === "undefined" || !url) return url;
  await new Promise<void>((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
  return url;
}

export async function fetchAiStyleTryOnJob(jobId: string): Promise<AiStyleTryOnJobResponse> {
  return apiJson<AiStyleTryOnJobResponse>(`/api/v1/ai/style-tryon/${encodeURIComponent(jobId)}/`);
}

export async function postAiStyleTryOnJobAction(
  jobId: string,
  action: "cancel" | "retry",
): Promise<AiStyleTryOnJobResponse> {
  return apiJson(`/api/v1/ai/style-tryon/${encodeURIComponent(jobId)}/`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export type PollAiStyleTryOnJobOptions = {
  timeoutMs?: number;
  onUpdate?: (job: AiStyleTryOnJobResponse) => void;
  onJobStarted?: (jobId: string) => void;
  signal?: AbortSignal;
};

async function pollAiStyleTryOnJob(
  jobId: string,
  options?: PollAiStyleTryOnJobOptions,
): Promise<AiStyleTryOnResponse> {
  const timeoutMs = options?.timeoutMs ?? TRYON_POLL_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  let delay = 0;
  let ticks = 0;
  while (Date.now() < deadline) {
    if (options?.signal?.aborted) throw new DOMException("Try-on bekor qilindi", "AbortError");
    if (delay > 0) await sleep(delay);
    const job = await fetchAiStyleTryOnJob(jobId);
    options?.onUpdate?.(job);
    if (job.status === "completed") {
      if (!job.preview_image) {
        throw new Error(job.detail ?? job.message ?? "Rasm yaratishda xatolik");
      }
      const result = presentTryOnResult({
        preview_image: job.preview_image,
        style_id: job.style_id,
        style_title: job.style_title,
        views: job.views,
      });
      result.preview_image = await decodeTryOnImage(result.preview_image);
      return result;
    }
    if (job.status === "failed" || job.status === "cancelled") {
      throw new Error(job.detail ?? job.message ?? "Rasm yaratishda xatolik");
    }
    ticks += 1;
    delay = delay === 0 ? TRYON_POLL_MS : Math.min(1200, Math.round(TRYON_POLL_MS * 1.35 ** ticks));
  }
  throw new Error("Rasm yaratish juda uzoq davom etdi. Qayta urinib ko'ring.");
}

export async function resumeAiStyleTryOnJob(
  jobId: string,
  pollOptions?: PollAiStyleTryOnJobOptions,
): Promise<AiStyleTryOnResponse> {
  pollOptions?.onJobStarted?.(jobId);
  return pollAiStyleTryOnJob(jobId, pollOptions);
}

export async function generateAiStyleTryOn(
  image: string,
  styleId: string,
  personaId?: ExplorePersonaId,
  inputSource?: "camera" | "gallery",
  pollOptions?: PollAiStyleTryOnJobOptions,
): Promise<AiStyleTryOnResponse> {
  const res = await apiFetch("/api/v1/ai/style-tryon/", {
    method: "POST",
    body: JSON.stringify({
      image,
      style_id: styleId,
      persona: personaId,
      ...(inputSource ? { input_source: inputSource } : {}),
    }),
  });
  const body = (await res.json().catch(() => null)) as
    AiStyleTryOnResponse | AiStyleTryOnJobResponse | { detail?: string; code?: string } | null;

  if (!res.ok) {
    throwFromMorphApiError(res, body, "Rasm yaratishda xatolik");
  }

  if (
    res.status === 202 &&
    body &&
    typeof body === "object" &&
    "job_id" in body &&
    typeof body.job_id === "string"
  ) {
    pollOptions?.onJobStarted?.(body.job_id);
    return pollAiStyleTryOnJob(body.job_id, pollOptions);
  }

  if (
    body &&
    typeof body === "object" &&
    "preview_image" in body &&
    typeof body.preview_image === "string"
  ) {
    const result = presentTryOnResult(body as AiStyleTryOnResponse);
    result.preview_image = await decodeTryOnImage(result.preview_image);
    return result;
  }

  throw new Error("Rasm yaratishda xatolik");
}

/** Front try-on → left/right/back (foydalanuvchi yuzi 360°). */
export async function generateAiStyleTryOnViews(
  payload: { image: string; style_id: string },
  pollOptions?: PollAiStyleTryOnJobOptions,
): Promise<AiStyleTryOnResponse> {
  const res = await apiFetch("/api/v1/ai/style-tryon-views/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => null)) as
    AiStyleTryOnResponse | AiStyleTryOnJobResponse | { detail?: string; code?: string } | null;

  if (!res.ok) {
    throwFromMorphApiError(res, body, "360° ko‘rinishlar yaratilmadi");
  }

  if (
    res.status === 202 &&
    body &&
    typeof body === "object" &&
    "job_id" in body &&
    typeof body.job_id === "string"
  ) {
    return pollAiStyleTryOnJob(body.job_id, {
      ...pollOptions,
      timeoutMs: pollOptions?.timeoutMs ?? MULTIVIEW_POLL_TIMEOUT_MS,
    });
  }

  if (
    body &&
    typeof body === "object" &&
    "views" in body &&
    body.views &&
    typeof body.views === "object"
  ) {
    const views = body.views as Partial<Record<TryOnViewId, string>>;
    return presentTryOnResult({
      preview_image: (body as AiStyleTryOnResponse).preview_image || views.front || payload.image,
      style_id: (body as AiStyleTryOnResponse).style_id || payload.style_id,
      style_title: (body as AiStyleTryOnResponse).style_title || "",
      views,
    });
  }

  throw new Error("360° ko‘rinishlar yaratilmadi");
}

export type MorphStudioOption = {
  id: string;
  label_uz: string;
  label_en: string;
  swatch?: string;
};

export type MorphStudioCategory = {
  id: string;
  label_uz: string;
  label_en: string;
  options: MorphStudioOption[];
};

export type MorphStudioCatalogResponse = {
  categories: MorphStudioCategory[];
};

export type MorphStudioEditResponse = {
  preview_image: string;
  preset_id: string;
  preset_label: string;
  style_id: string;
  style_title: string;
};

export async function fetchMorphStudioCatalog(): Promise<MorphStudioCatalogResponse> {
  return apiJson<MorphStudioCatalogResponse>("/api/v1/ai/style-studio/catalog/");
}

export async function generateMorphStudioEdit(
  image: string,
  presetId: string,
  meta?: { styleId?: string; styleTitle?: string },
): Promise<MorphStudioEditResponse> {
  // History/gallery: same-origin `/media/…` → absolute. Data URL: 2K → siqiladi (413 oldini olish).
  const imageSource = await prepareStudioImagePayload(toShareImageSource(image));
  const res = await apiFetch("/api/v1/ai/style-studio/", {
    method: "POST",
    body: JSON.stringify({
      image: imageSource,
      preset_id: presetId,
      style_id: meta?.styleId,
      style_title: meta?.styleTitle,
    }),
  });
  const body = (await res.json().catch(() => null)) as
    | MorphStudioEditResponse
    | {
        detail?: string;
        code?: string;
      }
    | null;
  if (!res.ok) {
    if (res.status === 413) {
      throw new Error("Rasm juda katta. Undo qilib qayta urinib ko‘ring yoki asl rasmni tanlang.");
    }
    throwFromMorphApiError(res, body, "Studio tahririda xatolik");
  }
  if (!body || typeof body !== "object" || !("preview_image" in body)) {
    throw new Error("Studio tahririda xatolik");
  }
  const result = body as MorphStudioEditResponse;
  // Keyingi tahrir uchun ham kichik payload saqlaymiz.
  if (result.preview_image?.startsWith("data:")) {
    try {
      result.preview_image = await prepareStudioImagePayload(result.preview_image);
    } catch {
      /* keep original preview */
    }
  }
  return result;
}

export type AiStyleHistoryEntryApi = {
  id: number;
  photo_url: string | null;
  face_shape_key: string;
  hair_type_key: string;
  source: "camera_scan" | "gallery" | "ai_analysis";
  scanned_at: string;
};

export type SaveAiStyleHistoryPayload = {
  image?: string;
  face_shape_key?: string;
  hair_type_key?: string;
  source: "camera_scan" | "gallery" | "ai_analysis";
  replace_latest?: boolean;
};

export async function fetchAiStyleHistory(): Promise<AiStyleHistoryEntryApi[]> {
  return apiJson<AiStyleHistoryEntryApi[]>("/api/v1/ai/style-history/");
}

export async function saveAiStyleHistory(
  payload: SaveAiStyleHistoryPayload,
): Promise<AiStyleHistoryEntryApi> {
  return apiJson<AiStyleHistoryEntryApi>("/api/v1/ai/style-history/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export type MorphAiLookShareApi = {
  id: string;
  style_id: string;
  title: string;
  before_url: string | null;
  after_url: string | null;
  share_page_url?: string;
  sharer_name?: string;
  created_at: string;
};

export type CreateMorphAiLookSharePayload = {
  style_id?: string;
  title?: string;
  before_image?: string;
  after_image: string;
};

export async function createMorphAiLookShare(
  payload: CreateMorphAiLookSharePayload,
): Promise<MorphAiLookShareApi> {
  return apiJson<MorphAiLookShareApi>("/api/v1/ai/look-share/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchMorphAiLookShare(shareId: string): Promise<MorphAiLookShareApi> {
  return apiJson<MorphAiLookShareApi>(`/api/v1/ai/look-share/${encodeURIComponent(shareId)}/`);
}

/** Ulashish sahifasi ochilganini sanaydi — viral halqa o‘lchovi uchun. */
export async function registerMorphAiLookShareView(shareId: string): Promise<void> {
  await apiJson<void>(`/api/v1/ai/look-share/${encodeURIComponent(shareId)}/view/`, {
    method: "POST",
  });
}

export type MorphAiGenerationApi = {
  id: number;
  style_id: string;
  title: string;
  persona_id: string;
  before_url: string | null;
  after_url: string | null;
  is_favorite: boolean;
  favorited_at: string | null;
  created_at: string;
};

export type SaveMorphAiGenerationPayload = {
  style_id?: string;
  title?: string;
  persona_id?: string;
  before_image?: string;
  after_image: string;
};

export async function fetchMorphAiGenerations(): Promise<MorphAiGenerationApi[]> {
  return apiJson<MorphAiGenerationApi[]>("/api/v1/ai/generations/");
}

export async function fetchMorphAiFavoriteGenerations(): Promise<MorphAiGenerationApi[]> {
  return apiJson<MorphAiGenerationApi[]>("/api/v1/ai/generations/?favorites=true");
}

export async function setMorphAiGenerationFavorite(
  id: number,
  is_favorite: boolean,
): Promise<MorphAiGenerationApi> {
  return apiJson<MorphAiGenerationApi>(`/api/v1/ai/generations/${id}/`, {
    method: "PATCH",
    body: JSON.stringify({ is_favorite }),
  });
}

export async function deleteMorphAiGeneration(id: number): Promise<void> {
  await apiJson<void>(`/api/v1/ai/generations/${id}/`, { method: "DELETE" });
}

export async function saveMorphAiGenerationRemote(
  payload: SaveMorphAiGenerationPayload,
): Promise<MorphAiGenerationApi> {
  return apiJson<MorphAiGenerationApi>("/api/v1/ai/generations/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function mapApiHistoryEntry(entry: AiStyleHistoryEntryApi): FaceProfileHistoryEntry {
  return {
    id: String(entry.id),
    photoDataUrl: entry.photo_url ?? "",
    faceShapeKey: (entry.face_shape_key || undefined) as FaceShapeKey | undefined,
    hairTypeKey: (entry.hair_type_key || undefined) as HairTypeKey | undefined,
    scannedAt: entry.scanned_at,
    source: entry.source,
  };
}

export async function refreshAiStyleHistoryCache(): Promise<FaceProfileHistoryEntry[]> {
  const userId = getActiveUserId();
  if (!userId) return loadFaceProfileHistory();
  try {
    const entries = await fetchAiStyleHistory();
    const mapped = entries.map(mapApiHistoryEntry).filter((e) => Boolean(e.photoDataUrl));
    syncFaceProfileHistoryCache(userId, mapped);
    return loadFaceProfileHistory(userId);
  } catch {
    return loadFaceProfileHistory(userId);
  }
}

/** Login yoki try-on sahifasida — yuz tarixi serverdan. */
export function primeAiStyleHistoryFromServer() {
  const userId = getActiveUserId();
  if (!userId) return;
  void refreshAiStyleHistoryCache();
}

export async function persistAiStyleHistory(payload: SaveAiStyleHistoryPayload): Promise<void> {
  const userId = getActiveUserId();
  if (!userId) return;
  if (!shouldPersistLooksToServer()) return;
  try {
    const saved = await saveAiStyleHistory(payload);
    if (!saved || !("id" in saved)) return;
    upsertFaceProfileHistoryEntry(mapApiHistoryEntry(saved), userId);
  } catch {
    /* local cache already updated */
  }
}

export type BarberMasterCardApi = {
  style_overview: {
    name: string;
    category: string;
    face_shape: string;
  };
  sides_and_back: {
    fade_type: "Skin" | "Low" | "Mid" | "High";
    starting_guard: number;
    transition_guard: number;
    neckline: string;
  };
  top_section: {
    estimated_length_cm: number;
    cutting_technique: "Point cut" | "Blunt";
    texturizing_level: string;
    styling_product: string;
  };
  beard_and_facial_hair: {
    present: boolean;
    style: string;
    cheek_line: string;
    length_mm: number;
  };
  notes_for_barber?: string;
};

export type BarberMasterCardResponse = {
  master_card: BarberMasterCardApi;
  fallback?: boolean;
  detail?: string;
};

export async function generateBarberMasterCard(payload: {
  image: string;
  style_name?: string;
}): Promise<BarberMasterCardResponse> {
  const res = await apiFetch("/api/v1/ai/barber-card/", {
    method: "POST",
    body: JSON.stringify({
      image: payload.image,
      style_name: payload.style_name,
    }),
  });
  const body = (await res.json().catch(() => null)) as
    BarberMasterCardResponse | { detail?: string } | null;
  if (!res.ok) {
    throwFromMorphApiError(res, body, "Barber Master Card yaratilmadi.");
  }
  if (!body || typeof body !== "object" || !("master_card" in body) || !body.master_card) {
    throw new Error("Barber Master Card javobi noto'g'ri.");
  }
  return body as BarberMasterCardResponse;
}

export type IngredientAlertType =
  | "sulfate_warning"
  | "silicone_warning"
  | "alcohol_warning"
  | "formaldehyde_warning"
  | "paraben_warning"
  | "heavy_oil_warning"
  | "fragrance_warning"
  | "hair_type_mismatch"
  | "irritant_warning"
  | "general_warning"
  | "comedogenic_warning"
  | "skin_type_mismatch"
  | "drying_alcohol";

export type IngredientScanAlert = {
  type: IngredientAlertType | string;
  ingredient: string;
  severity: "low" | "medium" | "high" | string;
  message_uz: string;
};

export type IngredientScanBeneficial = {
  ingredient: string;
  reason_uz: string;
};

export type IngredientScanResponse = {
  product_analysis: {
    safety_score: number;
    verdict: string;
    total_ingredients_count: number;
    product_name?: string;
    brand?: string;
  };
  ingredients: string[];
  critical_alerts: IngredientScanAlert[];
  beneficial_ingredients: IngredientScanBeneficial[];
  verdict?: "good" | "caution" | "bad" | "dangerous" | string;
  verdict_key?: string;
  match_score?: number;
  flags?: string[];
  good_flags?: string[];
  bad_flags?: string[];
  dangerous_flags?: string[];
  matched_product_id?: number | null;
  fit_uz?: string;
  catalog_notes_uz?: string;
  catalog_fit?: {
    match_percent?: number | null;
    fit_verdict?: string | null;
    fit_reasons?: string[];
  };
  hair_fit?: { overall?: number | null };
  matched_product?: {
    id: number;
    name: string;
    brand: string;
    category: string;
    image_url: string | null;
    usage_uz: string;
    purpose_uz: string;
    pros_uz: string;
    cons_uz: string;
    warnings_uz: string;
  } | null;
};

export async function scanIngredient(image: string): Promise<IngredientScanResponse> {
  const res = await apiFetch("/api/v1/ai/ingredient-scan/", {
    method: "POST",
    body: JSON.stringify({ image }),
  });
  const body = (await res.json().catch(() => null)) as
    IngredientScanResponse | { detail?: string } | null;
  if (!res.ok) {
    throwFromMorphApiError(res, body, "Tarkib tahlili muvaffaqiyatsiz.");
  }
  if (!body || typeof body !== "object" || !("product_analysis" in body)) {
    throw new Error("Tarkib tahlili javobi noto'g'ri.");
  }
  return body as IngredientScanResponse;
}

export type MorphChatLimits = {
  period?: "month" | "day" | "lifetime";
  token_limit?: number;
  token_used?: number | null;
  token_remaining?: number | null;
  daily_limit: number;
  daily_used: number | null;
  daily_remaining: number | null;
  warn_at?: number;
  should_warn?: boolean;
};

export type MorphAiPrivacyPrefs = {
  privacy_local_only: boolean;
  save_chat_history: boolean;
  persist_looks: boolean;
  limit_notify: boolean;
  use_tryon_context: boolean;
};

export type MorphAiPrivacyDataCounts = {
  chat_threads: number;
  chat_messages: number;
  looks: number;
  selfies: number;
  shares: number;
};

export type MorphAiPrivacyPayload = {
  prefs: MorphAiPrivacyPrefs;
  limits: MorphChatLimits;
  data: MorphAiPrivacyDataCounts;
  updated_at?: string | null;
};

export async function fetchMorphAiPrivacy(): Promise<MorphAiPrivacyPayload> {
  return apiJson<MorphAiPrivacyPayload>("/api/v1/ai/privacy/");
}

export async function patchMorphAiPrivacy(
  patch: Partial<MorphAiPrivacyPrefs>,
): Promise<MorphAiPrivacyPayload> {
  return apiJson<MorphAiPrivacyPayload>("/api/v1/ai/privacy/", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function deleteMorphAiPrivacyData(
  kind: "chats" | "looks" | "selfies" | "shares" | "all",
): Promise<MorphAiPrivacyPayload & { ok: boolean; deleted: Record<string, number> }> {
  return apiJson("/api/v1/ai/privacy/data/", {
    method: "DELETE",
    body: JSON.stringify({ kind }),
  });
}

export async function fetchMorphChatLimits(): Promise<MorphChatLimits> {
  return apiJson<MorphChatLimits>("/api/v1/ai/chat/limits/");
}

export type MorphChatMessageApi = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export type MorphChatSendPayload = {
  message: string;
  history?: Array<{
    role: "user" | "assistant";
    content: string;
    hairstyles?: Array<Pick<ChatHairstyleCard, "id" | "name" | "audience" | "gender">>;
  }>;
  context?: Record<string, unknown>;
  thread_id?: string;
  persist?: boolean;
};

export type CareProgressStoryPayload = {
  days_count: number;
  products_list: string[];
  user_goal: string;
};

export type CareProgressStoryResult = {
  progress_headline: string;
  ai_verdict: string;
  growth_tag: string;
};

function extractFirstJsonObject(text: string): string {
  const raw = text.trim();
  if (raw.startsWith("{") && raw.endsWith("}")) return raw;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("AI progress JSON topilmadi.");
  }
  return raw.slice(start, end + 1);
}

/**
 * Parvarish albomi story kartasi uchun qisqa AI verdict ishlab chiqaradi.
 * LLM chiqishi qat'iy JSON bo'lishi kerak; buzilgan javob fallback xatoga tushadi.
 */
export async function generateCareProgressStory(
  payload: CareProgressStoryPayload,
): Promise<CareProgressStoryResult> {
  const daysCount = Math.max(1, Number(payload.days_count) || 1);
  const products =
    payload.products_list
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 8)
      .join(", ") || "Mahsulot ko'rsatilmagan";
  const goal = payload.user_goal.trim() || "Soch parvarishi";

  const prompt = `You are Morf AI, an expert hair & skin care progress analyzer for the MySaloon app.
Analyze the user's care duration, products used, and progress to generate a catchy 1-sentence compliment and progress badge in Uzbek suitable for an Instagram Story overlay.

USER INPUT context:
- Care Duration: ${daysCount} days
- Products Used: ${products}
- Goal: ${goal}

RULES:
1. Output a very short, highly encouraging statement in Uzbek (Max 12 words).
2. Must sound aesthetic and shareable on social media.

OUTPUT FORMAT (JSON):
{
  "progress_headline": "Short catchy title (e.g., 30 Kunlik Transformatsiya 🔥)",
  "ai_verdict": "Short 1-sentence compliment (e.g., Sochlar sezilarli darajada qalin va sog'lom ko'rinishga keldi!)",
  "growth_tag": "+15% Zichlik"
}`;

  const { reply } = await sendMorphChatMessage({
    message: prompt,
    persist: false,
    context: {
      feature: "care_album_progress_story",
      days_count: daysCount,
      products_list: payload.products_list,
      user_goal: goal,
    },
  });

  let parsed: Partial<CareProgressStoryResult> = {};
  try {
    parsed = JSON.parse(extractFirstJsonObject(reply)) as CareProgressStoryResult;
  } catch {
    throw new Error("AI progress javobi noto'g'ri formatda keldi.");
  }

  const progress_headline = (parsed.progress_headline || "").trim();
  const ai_verdict = (parsed.ai_verdict || "").trim();
  const growth_tag = (parsed.growth_tag || "").trim();
  if (!progress_headline || !ai_verdict || !growth_tag) {
    throw new Error("AI progress javobi to'liq emas.");
  }
  return { progress_headline, ai_verdict, growth_tag };
}

export type ChatHairstyleCard = {
  id: string;
  name: string;
  image_url: string;
  description?: string;
  audience?: string;
  gender?: string;
  hair_length?: string;
  hair_texture?: string;
  tags?: string[];
};

export type ChatImageLayout =
  "single_image" | "image_pair" | "image_grid" | "image_carousel" | "comparison";

export type ChatContentBlock =
  { type: "text"; content: string } | { type: ChatImageLayout; items: ChatHairstyleCard[] };

export type MorphChatStoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  hairstyles?: ChatHairstyleCard[];
  blocks?: ChatContentBlock[];
  type?: string;
  context?: {
    hairstyles?: ChatHairstyleCard[];
    blocks?: ChatContentBlock[];
    type?: string;
  };
};

export type MorphChatThreadRemote = {
  id: string;
  title?: string;
  preview?: string;
  message_count?: number;
  created_at?: string | null;
  updated_at?: string | null;
  messages?: MorphChatStoredMessage[];
};

export async function fetchMorphChatThreads(options?: {
  messages?: boolean;
}): Promise<MorphChatThreadRemote[]> {
  const q = options?.messages ? "?messages=1" : "";
  const rows = await apiJson<MorphChatThreadRemote[] | null>(`/api/v1/ai/chat/threads/${q}`);
  return Array.isArray(rows) ? rows : [];
}

export type MorphChatTurn = {
  reply: string;
  limits: MorphChatLimits;
  type?: string;
  hairstyles?: ChatHairstyleCard[];
  blocks?: ChatContentBlock[];
};

function chatTurnFromBody(
  body: {
    reply?: string;
    limits?: MorphChatLimits;
    type?: string;
    hairstyles?: ChatHairstyleCard[];
    blocks?: ChatContentBlock[];
  } | null,
): MorphChatTurn {
  return {
    reply: body?.reply || "",
    limits: body?.limits ?? { daily_limit: 10000, daily_used: null, daily_remaining: null },
    type: body?.type,
    hairstyles: Array.isArray(body?.hairstyles) ? body.hairstyles : undefined,
    blocks: Array.isArray(body?.blocks) ? body.blocks : undefined,
  };
}

export async function sendMorphChatMessage(payload: MorphChatSendPayload): Promise<MorphChatTurn> {
  const res = await apiFetch("/api/v1/ai/chat/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => null)) as {
    reply?: string;
    limits?: MorphChatLimits;
    detail?: string;
    code?: string;
    type?: string;
    hairstyles?: ChatHairstyleCard[];
    blocks?: ChatContentBlock[];
  } | null;
  if (!res.ok) {
    throwFromMorphApiError(res, body, "Chat javob bermadi");
  }
  if (!body?.reply) throw new Error("Chat javobi noto'g'ri");
  return chatTurnFromBody(body);
}

type StreamEvent = {
  delta?: string;
  done?: boolean;
  reply?: string;
  limits?: MorphChatLimits;
  error?: string;
  status?: number;
  type?: string;
  hairstyles?: ChatHairstyleCard[];
  blocks?: ChatContentBlock[];
  block?: ChatContentBlock;
};

function parseSseBuffer(buffer: string): { events: StreamEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  const events: StreamEvent[] = [];
  for (const part of parts) {
    const line = part
      .split("\n")
      .filter((row) => row.startsWith("data:"))
      .map((row) => row.slice(5).trim())
      .join("");
    if (!line) continue;
    try {
      events.push(JSON.parse(line) as StreamEvent);
    } catch {
      /* ignore */
    }
  }
  return { events, rest };
}

export async function streamMorphChatMessage(
  payload: MorphChatSendPayload,
  onDelta: (chunk: string) => void,
  onBlock?: (block: ChatContentBlock) => void,
): Promise<MorphChatTurn> {
  const res = await apiFetch("/api/v1/ai/chat/", {
    method: "POST",
    headers: { Accept: "text/event-stream" },
    body: JSON.stringify({ ...payload, stream: true }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throwFromMorphApiError(res, body, "Chat javob bermadi");
  }
  let reply = "";
  let responseType: string | undefined;
  let hairstyles: ChatHairstyleCard[] | undefined;
  let blocks: ChatContentBlock[] | undefined;
  let limits: MorphChatLimits = {
    daily_limit: 10000,
    daily_used: null,
    daily_remaining: null,
  };
  const applyEvent = (event: StreamEvent) => {
    if (event.error) {
      throwFromMorphApiError(
        new Response(null, { status: event.status || 500 }),
        { detail: event.error },
        event.error,
      );
    }
    if (event.block) {
      blocks = [...(blocks ?? []), event.block];
      onBlock?.(event.block);
    }
    if (event.delta) {
      reply += event.delta;
      onDelta(event.delta);
    }
    if (event.done) {
      if (event.reply) reply = event.reply;
      if (event.limits) limits = event.limits;
      if (event.type) responseType = event.type;
      if (Array.isArray(event.hairstyles)) hairstyles = event.hairstyles;
      if (Array.isArray(event.blocks)) blocks = event.blocks;
    }
  };
  const applyBuffer = (buffer: string, flush: boolean) => {
    const normalized =
      flush && buffer.trim() && !buffer.endsWith("\n\n") ? `${buffer}\n\n` : buffer;
    const parsed = parseSseBuffer(normalized);
    for (const event of parsed.events) applyEvent(event);
    return parsed.rest;
  };

  const canStream = Boolean(res.body && typeof res.body.getReader === "function");
  if (!canStream) {
    applyBuffer(await res.text(), true);
  } else {
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        applyBuffer(buffer, true);
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      buffer = applyBuffer(buffer, false);
    }
  }
  if (!reply.trim()) throw new Error("Chat javobi noto'g'ri");
  return { reply, limits, type: responseType, hairstyles, blocks };
}

export type MorphVoiceGender = "male" | "female";

export async function transcribeMorphVoice(payload: {
  blob: Blob;
  lang?: "auto" | "uz" | "ru";
}): Promise<{ text: string; lang: string }> {
  const mime = payload.blob.type || "audio/webm";
  const name = mime.includes("webm") ? "speech.webm" : "speech.m4a";
  const fd = new FormData();
  fd.append("audio", payload.blob, name);
  fd.append("lang", payload.lang || "auto");
  fd.append("mime", mime);
  const res = await apiFetch("/api/v1/ai/chat/voice/transcribe/", {
    method: "POST",
    body: fd,
  });
  const body = (await res.json().catch(() => null)) as {
    text?: string;
    lang?: string;
    detail?: string;
    code?: string;
  } | null;
  if (!res.ok) {
    throwFromMorphApiError(res, body, "Ovoz aniqlanmadi");
  }
  const text = (body?.text || "").trim();
  if (!text) throw new Error("Ovoz aniqlanmadi");
  return { text, lang: body?.lang || "uz" };
}

export async function speakMorphVoice(payload: {
  text: string;
  lang?: "uz" | "ru" | "auto";
}): Promise<{ audioBase64: string; mime: string }> {
  const res = await apiFetch("/api/v1/ai/chat/voice/speak/", {
    method: "POST",
    body: JSON.stringify({
      text: payload.text,
      lang: payload.lang && payload.lang !== "auto" ? payload.lang : undefined,
    }),
  });
  const body = (await res.json().catch(() => null)) as {
    audio_base64?: string;
    mime?: string;
    detail?: string;
    code?: string;
  } | null;
  if (!res.ok) {
    throwFromMorphApiError(res, body, "Ovoz yaratilmadi");
  }
  if (!body?.audio_base64) throw new Error("Ovoz yaratilmadi");
  return { audioBase64: body.audio_base64, mime: body.mime || "audio/wav" };
}
