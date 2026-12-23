import type { HairScan } from "../api/hair-advisor";

export type RecognitionMeta = {
  recognition_status?:
    | "none"
    | "exact"
    | "ambiguous"
    | "exact_match"
    | "probable_match"
    | "not_found"
    | "insufficient_image_quality"
    | "service_unavailable";
  ui_message_key?: string;
  candidate_ids?: number[];
  ocr_brand?: string;
  ocr_product_name?: string;
};

const PICK_STATUSES = new Set(["ambiguous", "probable_match"]);

export function shouldOpenProductPick(scan: HairScan): boolean {
  const meta = (scan.recognition_meta ?? {}) as RecognitionMeta;
  const status = meta.recognition_status;
  if (!status || !PICK_STATUSES.has(status)) return false;
  const listed = scan.product_candidates?.length ?? 0;
  const ids = meta.candidate_ids?.length ?? 0;
  return listed >= 1 || ids >= 1;
}

export function isScannerServiceError(scan: HairScan): boolean {
  return (
    scan.status === "failed" &&
    (scan.error_code === "service_unavailable" ||
      (scan.recognition_meta as RecognitionMeta | undefined)?.recognition_status ===
        "service_unavailable")
  );
}

export function isInsufficientImageQuality(scan: HairScan): boolean {
  return (
    scan.status === "failed" &&
    (scan.error_code === "insufficient_image_quality" ||
      (scan.recognition_meta as RecognitionMeta | undefined)?.recognition_status ===
        "insufficient_image_quality")
  );
}

export function nextPhaseAfterScan(scan: HairScan): "pick" | "resolve" | "not_found" | "error" {
  if (scan.status === "failed") return "error";
  if (scan.status === "product_not_found") return "not_found";
  if (shouldOpenProductPick(scan)) return "pick";
  return "resolve";
}

/** POST /scans/ javobi — 400/422/503 da ham HairScan qaytishi mumkin. */
export function isHairScanRecord(v: unknown): v is HairScan {
  if (!v || typeof v !== "object") return false;
  const row = v as HairScan;
  return typeof row.id === "string" && typeof row.status === "string";
}