import { buildCountryPatterns, buildKeywordRegex, type CountryPattern, COUNTRIES, type CountryConfig } from "./config.js";

export interface ExtractedNumber {
  raw: string;
  cleaned: string;
  country: string;
  countryCode: string;
  context: string;
}

const COUNTRY_PATTERNS: CountryPattern[] = buildCountryPatterns();
const KEYWORD_REGEX: RegExp = buildKeywordRegex();
const GENERIC_REGEX = /(?:\+?\d{10,15})/g;

const KNOWN_CODES = [...new Set(COUNTRY_PATTERNS.map((c) => c.code))]
  .sort((a, b) => b.length - a.length);

function looksLikeInternational(n: string): boolean {
  for (const code of KNOWN_CODES) {
    if (n.startsWith(code) && n.length >= code.length + 7) return true;
  }
  return false;
}

/** Normalize a local number to international format for a given country */
function normalizeLocal(digits: string, config: CountryConfig): string | null {
  if (digits.startsWith(config.code + "9") || digits.startsWith(config.code)) {
    return digits.length >= 10 ? "+" + digits : null;
  }
  const d = digits.replace(/^0+/, "");
  for (const areaCode of config.areaCodes) {
    if (!d.startsWith(areaCode)) continue;
    const rest = d.slice(areaCode.length);
    // Argentina: "15" prefix = old mobile format → +54 9 areaCode number
    if (config.code === "54" && rest.startsWith("15")) {
      const num = rest.slice(2);
      if (num.length >= 6 && num.length <= 8) return "+549" + areaCode + num;
    }
    // Brazil: mobile numbers start with 9 after area code
    if (config.code === "55" && rest.startsWith("9") && rest.length === 9) {
      return "+55" + areaCode + rest;
    }
    if (rest.length >= 6 && rest.length <= 8) return "+" + config.code + areaCode + rest;
    break;
  }
  return null;
}

function findCountryConfig(code: string): CountryConfig | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

function cleanNumber(raw: string, defaultConfig?: CountryConfig): string {
  let n = raw.replace(/[\s\-\(\)\.]/g, "");
  n = n.replace(/^(?:whatsapp|whats app|wsp|zap|celular|teléfono|telefono|telefone|contacto|contato|cel\.?|tel\.?|llamar|llame|marcar|ligar|ligue|fone|wa)[:：]?\s*/i, "");
  if (n.startsWith("00")) {
    n = "+" + n.slice(2);
  } else if (!n.startsWith("+")) {
    if (looksLikeInternational(n)) {
      n = "+" + n;
    } else if (defaultConfig) {
      const norm = normalizeLocal(n, defaultConfig);
      n = norm || "+" + defaultConfig.code + n;
    } else {
      n = "+" + n;
    }
  }
  return n;
}

function detectCountry(cleaned: string): CountryPattern | undefined {
  for (const cp of COUNTRY_PATTERNS) {
    if (new RegExp(`^\\+?${cp.code}`).test(cleaned)) return cp;
  }
  return undefined;
}

interface Span { start: number; end: number }
function overlaps(spans: Span[], start: number, end: number): boolean {
  return spans.some((s) => !(end <= s.start || start >= s.end));
}
function collapseSpans(spans: Span[]): Span[] {
  if (!spans.length) return [];
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  const merged: Span[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const last = merged[merged.length - 1];
    if (sorted[i].start <= last.end) {
      last.end = Math.max(last.end, sorted[i].end);
    } else {
      merged.push(sorted[i]);
    }
  }
  return merged;
}

function getUncoveredRanges(text: string, spans: Span[]): Span[] {
  if (!spans.length) return [{ start: 0, end: text.length }];
  const uncovered: Span[] = [];
  let pos = 0;
  for (const s of spans) {
    if (pos < s.start) uncovered.push({ start: pos, end: s.start });
    pos = s.end;
  }
  if (pos < text.length) uncovered.push({ start: pos, end: text.length });
  return uncovered;
}

/**
 * Extract all phone numbers from unstructured text.
 * Uses a 3-layer strategy:
 *   1. Keyword-context match (e.g. "WhatsApp: +54...")
 *   2. Country-pattern match (international + local area code formats)
 *   3. Generic fallback on uncovered text regions
 */
export function extractNumbers(text: string, marketHint?: string): ExtractedNumber[] {
  const results: ExtractedNumber[] = [];
  const seen = new Set<string>();
  const matchedSpans: Span[] = [];

  let defaultConfig: CountryConfig | undefined;
  if (marketHint) {
    defaultConfig = COUNTRIES.find((c) =>
      [c.country, c.country.toLowerCase()].some((m) =>
        marketHint!.toLowerCase().includes(m)
      )
    );
  }

  // Layer 1: keyword-context match
  let m: RegExpExecArray | null;
  KEYWORD_REGEX.lastIndex = 0;
  while ((m = KEYWORD_REGEX.exec(text)) !== null) {
    const raw = m[0];
    const cleaned = cleanNumber(raw, defaultConfig);
    if (seen.has(cleaned)) continue;
    seen.add(cleaned);
    matchedSpans.push({ start: m.index, end: m.index + raw.length });
    const ctx = text.substring(Math.max(0, m.index - 40), Math.min(text.length, m.index + raw.length + 40));
    const ctry = detectCountry(cleaned);
    results.push({
      raw, cleaned,
      country: ctry?.country ?? (marketHint || "unknown"),
      countryCode: ctry?.code ?? (defaultConfig?.code ?? ""),
      context: ctx.trim(),
    });
  }

  // Layer 2: per-country pattern match
  for (const cp of COUNTRY_PATTERNS) {
    cp.regex.lastIndex = 0;
    while ((m = cp.regex.exec(text)) !== null) {
      const span: Span = { start: m.index, end: m.index + m[0].length };
      if (overlaps(matchedSpans, span.start, span.end)) continue;
      const raw = m[0];
      // Skip local-format matches that are preceded by a different country code
      // e.g. "+52 55 1234 5678" should not match Brazil area code "55"
      if (!raw.match(/^\+|^00/)) {
        const before = text.substring(Math.max(0, m.index - 4), m.index);
        const prefixMatch = before.match(/(?:\+|00)(\d{1,3})\s*$/);
        if (prefixMatch && prefixMatch[1] !== cp.code) continue;
      }
      const cleaned = cleanNumber(raw, findCountryConfig(cp.code));
      if (seen.has(cleaned)) continue;
      seen.add(cleaned);
      matchedSpans.push(span);
      const ctx = text.substring(Math.max(0, m.index - 40), Math.min(text.length, m.index + raw.length + 40));
      results.push({
        raw, cleaned,
        country: cp.country,
        countryCode: cp.code,
        context: ctx.trim(),
      });
    }
  }

  // Layer 3: generic fallback on uncovered ranges
  const merged = collapseSpans(matchedSpans);
  const uncovered = getUncoveredRanges(text, merged);
  GENERIC_REGEX.lastIndex = 0;
  while ((m = GENERIC_REGEX.exec(text)) !== null) {
    const span: Span = { start: m.index, end: m.index + m[0].length };
    const inUncovered = uncovered.some((u) => span.start >= u.start && span.end <= u.end);
    if (!inUncovered) continue;
    const raw = m[0];
    const cleaned = cleanNumber(raw, defaultConfig);
    if (seen.has(cleaned)) continue;
    if (cleaned.replace(/\D/g, "").length < 8) continue;
    seen.add(cleaned);
    const ctx = text.substring(Math.max(0, m.index - 40), Math.min(text.length, m.index + raw.length + 40));
    const ctry = detectCountry(cleaned);
    results.push({
      raw, cleaned,
      country: ctry?.country ?? (marketHint || "unknown"),
      countryCode: ctry?.code ?? (defaultConfig?.code ?? ""),
      context: ctx.trim(),
    });
  }

  return results;
}

/** Deduplicate by cleaned number */
export function deduplicate(numbers: ExtractedNumber[]): ExtractedNumber[] {
  const map = new Map<string, ExtractedNumber>();
  for (const n of numbers) numbersToMap(map, n);
  return Array.from(map.values());
}

function numbersToMap(map: Map<string, ExtractedNumber>, n: ExtractedNumber) {
  if (!map.has(n.cleaned)) map.set(n.cleaned, n);
}
