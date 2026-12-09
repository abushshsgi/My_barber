/** 9 xonali O‘zbekiston raqami. Backend `normalize_uz_phone` bilan bir xil. */
export function normalizeUzPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.startsWith("998")) return digits.slice(3, 12);
  return digits.slice(0, 9);
}

export function formatUzPhoneDisplay(nine: string): string {
  const d = normalizeUzPhone(nine);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)} ${d.slice(2)}`;
  if (d.length <= 7) return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`;
  return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
}

export function isCompleteUzPhone(input: string): boolean {
  return normalizeUzPhone(input).length === 9;
}
