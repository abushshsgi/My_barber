import {
  isHairScanRecord,
  isInsufficientImageQuality,
  isScannerServiceError,
  nextPhaseAfterScan,
  shouldOpenProductPick,
} from "../lib/hair-advisor-scanner-logic";
import type { HairScan } from "../api/hair-advisor";
import { isDuplicateBarcodeSubmit, validateRetailBarcodeChecksum } from "@mybarber/scanner";

describe("validateRetailBarcodeChecksum", () => {
  it("accepts valid EAN-13", () => {
    expect(validateRetailBarcodeChecksum("5901234123457").valid).toBe(true);
  });
  it("rejects bad check digit", () => {
    expect(validateRetailBarcodeChecksum("5901234123450").valid).toBe(false);
  });
});

describe("shouldOpenProductPick", () => {
  it("opens pick for ambiguous catalog matches", () => {
    const scan = {
      recognition_meta: { recognition_status: "ambiguous", candidate_ids: [1, 2] },
      product_candidates: [{ id: 1 }, { id: 2 }],
    } as HairScan;
    expect(shouldOpenProductPick(scan)).toBe(true);
  });
  it("skips exact match", () => {
    const scan = {
      recognition_meta: { recognition_status: "exact" },
      product_candidates: [],
    } as HairScan;
    expect(shouldOpenProductPick(scan)).toBe(false);
  });
});

describe("nextPhaseAfterScan", () => {
  it("routes statuses predictably", () => {
    expect(nextPhaseAfterScan({ status: "product_not_found" } as HairScan)).toBe("not_found");
    expect(nextPhaseAfterScan({ status: "failed" } as HairScan)).toBe("error");
    expect(
      nextPhaseAfterScan({
        status: "needs_confirmation",
        recognition_meta: { recognition_status: "ambiguous", candidate_ids: [1, 2] },
        product_candidates: [{ id: 1 }, { id: 2 }],
      } as HairScan),
    ).toBe("pick");
    expect(
      nextPhaseAfterScan({
        status: "product_found",
        recognition_meta: { recognition_status: "exact" },
      } as HairScan),
    ).toBe("resolve");
  });
});

describe("scanner error helpers", () => {
  it("detects service_unavailable", () => {
    expect(
      isScannerServiceError({
        status: "failed",
        error_code: "service_unavailable",
      } as HairScan),
    ).toBe(true);
  });
  it("detects insufficient_image_quality", () => {
    expect(
      isInsufficientImageQuality({
        status: "failed",
        recognition_meta: { recognition_status: "insufficient_image_quality" },
      } as HairScan),
    ).toBe(true);
  });
});

describe("isHairScanRecord", () => {
  it("detects scan payloads from error responses", () => {
    expect(
      isHairScanRecord({
        id: "550e8400-e29b-41d4-a716-446655440000",
        status: "failed",
        error_code: "invalid_barcode",
      }),
    ).toBe(true);
    expect(isHairScanRecord({ detail: "blocked" })).toBe(false);
  });
});

describe("isDuplicateBarcodeSubmit", () => {
  it("blocks repeat within debounce window", () => {
    const now = 10_000;
    expect(isDuplicateBarcodeSubmit("5901234123457", "5901234123457", 9_500, now)).toBe(true);
    expect(isDuplicateBarcodeSubmit("5901234123457", "5901234123457", 1_000, now)).toBe(false);
  });
});