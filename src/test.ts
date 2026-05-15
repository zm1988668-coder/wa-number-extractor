import { extractNumbers, deduplicate } from "./index.js";

const testCases = [
  // Argentina international
  { text: "WhatsApp +54 9 11 3468-1103 contacto", expect: "+5491134681103" },
  // Argentina local with 15 prefix
  { text: "cel: 011 15-6123-4567", expect: "+5491161234567" },
  // Argentina parenthesized area code
  { text: "llamar al (0351) 456-7890", expect: "+543514567890" },
  // Argentina keyword context
  { text: "teléfono 351 789-0123", expect: "+543517890123" },
  // Plain +54
  { text: "+54 341 567-8901", expect: "+543415678901" },
  // Brazil
  { text: "WhatsApp +55 11 98765-4321", expect: "+5511987654321" },
  // Mexico (with market hint)
  { text: "+52 55 1234 5678", expect: "+525512345678", market: "Mexico" },
  // Price should NOT match
  { text: "precio $15.000 pesos", expect: null },
  // Multi-number extraction
  { text: "contacto: +54 9 11 3468-1103 o también 011 15-6123-4567", expect: 2 },
];

let passed = 0;
let failed = 0;

for (const tc of testCases) {
  const results = extractNumbers(tc.text, (tc as any).market || "Argentina");
  if (tc.expect === null) {
    if (results.length === 0) {
      passed++;
    } else {
      failed++;
      console.log(`FAIL: "${tc.text}" → got ${results[0]?.cleaned}, expected no match`);
    }
  } else if (typeof tc.expect === "string") {
    const found = results.find((r) => r.cleaned === tc.expect);
    if (found) {
      passed++;
    } else {
      failed++;
      console.log(`FAIL: "${tc.text}" → got [${results.map((r) => r.cleaned).join(", ")}], expected ${tc.expect}`);
    }
  } else if (typeof tc.expect === "number") {
    if (results.length >= tc.expect) {
      passed++;
    } else {
      failed++;
      console.log(`FAIL: "${tc.text}" → got ${results.length} results, expected at least ${tc.expect}`);
    }
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
