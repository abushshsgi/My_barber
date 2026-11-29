/** Align admin product entry with scanner + resolver GTIN rules (@mybarber/scanner). */

import { validateRetailBarcodeChecksum } from "@mybarber/scanner";

export function canonicalRetailBarcode(raw: string): { digits: string; valid: boolean; normalized: string } {
  const check = validateRetailBarcodeChecksum(raw);
  const digits = String(check.normalized || "").replace(/\D/g, "");
  return { digits, valid: check.valid, normalized: digits };
}