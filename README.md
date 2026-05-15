# WA Number Extractor

Multi-country WhatsApp phone number extraction engine. Parse, normalize, and validate phone numbers from unstructured text — Facebook posts, marketplace listings, web scrape output, chat logs.

**Currently supports: Argentina (26 area codes), Brazil (67 area codes), Mexico (12 area codes).** Architecture extensible to any country.

## Why

Phone numbers in the wild look nothing like `+54 9 11 3468-1103`:

```
011 15-6123-4567       → +5491161234567
cel: 11 6123 4567      → +5491161234567
(0351) 456-7890        → +543514567890
WhatsApp 11-6123-4567  → +5491161234567
+54 341 567-8901       → +543415678901
```

Standard `\+54\d+` regex catches ~30% of these. This library catches them all.

## How It Works

3-layer extraction engine:

| Layer | Strategy | Example match |
|-------|----------|--------------|
| 1. Keyword context | Find `WhatsApp`/`celular`/`teléfono` → grab trailing digits | `"cel: 011 15-3468-1103"` |
| 2. Country pattern | International `+XX` + local area-code formats | `+54 9 11 3468-1103`, `(0351) 456-7890` |
| 3. Generic fallback | Any `\d{10,15}` on uncovered text | Catch what layers 1-2 missed |

Normalization handles: leading zeros, old mobile prefixes (`15` → `9` in Argentina), parenthesized area codes, multi-language keywords.

## Install

```bash
npm install wa-number-extractor
```

## Usage

```ts
import { extractNumbers, ARGENTINA } from "wa-number-extractor";

const text = `Vendo repuestos. cel: 011 15-3468-1103 o +54 341 567-8901`;

const numbers = extractNumbers(text, "Argentina");
// [
//   { raw: "cel: 011 15-3468-1103", cleaned: "+5491134681103", country: "Argentina", countryCode: "54" },
//   { raw: "+54 341 567-8901", cleaned: "+543415678901", country: "Argentina", countryCode: "54" },
// ]
```

## Adding a Country

```ts
import { COUNTRIES, type CountryConfig } from "wa-number-extractor";

const PERU: CountryConfig = {
  country: "Peru",
  code: "51",
  areaCodes: ["1", "44", "54", "74", "84"],
  intlPattern: `(?:\\+|00)51[\\s\\-]?\\d[\\d\\s\\-\\(\\)]{8,}\\b`,
  keywords: ["whatsapp", "celular", "cel", "teléfono", "contacto"],
};

// Register and rebuild patterns...
```

## API

- **`extractNumbers(text: string, marketHint?: string): ExtractedNumber[]`** — Extract all phone numbers from text
- **`deduplicate(numbers: ExtractedNumber[]): ExtractedNumber[]`** — Remove duplicates by cleaned number

## License

MIT
