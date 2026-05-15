/** Supported country configurations */
export interface CountryConfig {
  country: string;
  code: string;
  areaCodes: string[];
  /** Regex for international format: +{code}... */
  intlPattern: string;
  /** Keywords that often precede a phone number in this country's languages */
  keywords: string[];
}

/** Pre-built regex for runtime matching */
export interface CountryPattern {
  country: string;
  code: string;
  regex: RegExp;
  markets: string[];
}

export const ARGENTINA: CountryConfig = {
  country: "Argentina",
  code: "54",
  areaCodes: [
    "2966", "11", "351", "341", "261", "221", "223", "381", "387", "342", "299",
    "280", "291", "343", "358", "362", "364", "370", "376", "379", "380",
    "383", "385", "388",
  ],
  intlPattern: `(?:\\+|00)54[\\s\\-]?9?[\\s\\-]?\\d[\\d\\s\\-\\(\\)]{8,}\\b`,
  keywords: ["whatsapp", "wa", "wsp", "celular", "cel", "teléfono", "telefono", "contacto", "llamar", "llame"],
};

export const BRAZIL: CountryConfig = {
  country: "Brazil",
  code: "55",
  areaCodes: [
    "11", "12", "13", "14", "15", "16", "17", "18", "19",
    "21", "22", "24", "27", "28",
    "31", "32", "33", "34", "35", "37", "38",
    "41", "42", "43", "44", "45", "46", "47", "48", "49",
    "51", "53", "54", "55",
    "61", "62", "63", "64", "65", "66", "67", "68", "69",
    "71", "73", "74", "75", "77", "79",
    "81", "82", "83", "84", "85", "86", "87", "88", "89",
    "91", "92", "93", "94", "95", "96", "97", "98", "99",
  ],
  intlPattern: `(?:\\+|00)55[\\s\\-]?\\d[\\d\\s\\-\\(\\)]{9,}\\b`,
  keywords: ["whatsapp", "whats", "zap", "celular", "cel", "telefone", "contato", "ligar", "ligue", "fone"],
};

export const MEXICO: CountryConfig = {
  country: "Mexico",
  code: "52",
  areaCodes: [
    "33", "55", "81", "656", "664", "686", "722", "844", "871", "899",
    "998", "999",
  ],
  intlPattern: `(?:\\+|00)52[\\s\\-]?\\d[\\d\\s\\-\\(\\)]{9,}\\b`,
  keywords: ["whatsapp", "celular", "cel", "teléfono", "telefono", "contacto", "llamar", "marcar"],
};

/** All supported countries */
export const COUNTRIES: CountryConfig[] = [ARGENTINA, BRAZIL, MEXICO];

/** Build runtime regex patterns from country configs */
export function buildCountryPatterns(): CountryPattern[] {
  return COUNTRIES.map((c) => {
    const areaCodeGroup = c.areaCodes.join("|");
    const localPart = `\\(?0?(${areaCodeGroup})\\)?[\\s\\-]?(?:15[\\s\\-])?\\d[\\d\\s\\-]{5,}`;
    const fullPattern = `${c.intlPattern}|${localPart}`;
    return {
      country: c.country,
      code: c.code,
      regex: new RegExp(fullPattern, "g"),
      markets: [c.country, c.country.toLowerCase()],
    };
  });
}

/** Keyword regex built from all country configs */
export function buildKeywordRegex(): RegExp {
  const allKeywords = COUNTRIES.flatMap((c) => c.keywords);
  const unique = [...new Set(allKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))];
  return new RegExp(`(${unique.join("|")})[:\\s]{0,10}\\+?[\\d\\s\\-\\(\\)]{7,20}`, "gi");
}
