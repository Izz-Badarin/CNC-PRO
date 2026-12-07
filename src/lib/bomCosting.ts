export function bomCostKey(category: string, item: string, unit: string): string {
  const normalize = (value: string) =>
    value
      .normalize("NFKC")
      .replace(/[×]/g, "x")
      .replace(/[—–]/g, "-")
      .replace(/[·]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  return JSON.stringify([normalize(category), normalize(item), normalize(unit)]);
}

export function normalizeBomCurrency(value: unknown): string {
  return typeof value === "string" && /^[a-z]{3}$/i.test(value.trim())
    ? value.trim().toUpperCase()
    : "USD";
}

export function sanitizeBomUnitCosts(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value)
      .filter((entry): entry is [string, number] =>
        typeof entry[0] === "string" && typeof entry[1] === "number" && Number.isFinite(entry[1]) && entry[1] >= 0,
      ),
  );
}

export function formatBomMoney(amount: number, currency: string): string {
  const code = normalizeBomCurrency(currency);
  const formatted = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${code} ${formatted}`;
}
