// Turns raw ingredient text (from Tesseract, Gemini or typing) into ONE comma-separated string
// the engine's parseLabel understands. Pure function: no network, no state.
//
// - strips an "Ingredients" header and bullets
// - joins line breaks into commas, except inside parentheses (there they become spaces)
// - keeps section prefixes such as "Noodles:" and "Masala Tastemaker:"
// - fixes common OCR slips in INS codes (O->0, l/I->1 inside code-like tokens)

const BULLET = /^\s*(?:[•●▪◦·*‣⁃–—-]|\d{1,2}[.)])\s+/;
const HEADER = /^\s*(?:[il1]ngred[il1]ents?|ingredient\s+list|ingredients?\s*&\s*additives)\s*(?:list)?\s*[:\-–]?\s*/i;
const SECTION_LINE = /^[A-Za-z][A-Za-z &/'-]{1,30}:$/;
const SEPARATOR_END = /[,;:(&]$/;

// "45l(i)" -> "451(i)", "5O8" -> "508". Only tokens that already look mostly numeric are touched.
function fixCodeToken(tok) {
  const digits = (tok.match(/\d/g) || []).length;
  if (digits < 2) return tok;
  return tok.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5');
}

function fixOcrSlips(s) {
  return s
    .replace(/[{]/g, '(')
    .replace(/[}]/g, ')')
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\b[l1|]NS\b/g, 'INS')
    .replace(/\bINS\s*[-:]?\s*/g, 'INS ')
    // code-like tokens: 3-4 chars of digits/look-alikes, optional letter suffix, optional (i)
    .replace(/\b([0-9OoIl|S]{3,4})(?=[a-d]?\b|\s*\([ivx]+\))/g, (m) => fixCodeToken(m))
    // roman-numeral suffix written as (l) or (1) after a code -> (i)
    .replace(/(\d{3,4}[a-d]?)\s*\((?:l|1|I)\)/g, '$1(i)')
    .replace(/(\d{3,4}[a-d]?)\s*\((?:ll|11|II)\)/g, '$1(ii)')
    // words split by a hyphen at a line break: "Hydro-\nlysed" -> "Hydrolysed"
    .replace(/([a-z])-\s*\n\s*([a-z])/g, '$1$2');
}

function stripLine(line) {
  return line.replace(BULLET, '').trim();
}

// Decide how a newline should be joined, outside parentheses.
function detectMode(lines) {
  if (lines.some((l) => BULLET.test(l))) return 'bullets';
  const body = lines.map(stripLine).filter((l) => l && !SECTION_LINE.test(l));
  if (body.length <= 1) return 'paragraph';
  const withCommas = body.filter((l) => l.includes(',')).length;
  return withCommas >= body.length / 2 ? 'paragraph' : 'list';
}

function balanceParens(s) {
  let depth = 0;
  let out = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') {
      if (depth === 0) continue; // drop a stray closing bracket
      depth--;
    }
    out += ch;
  }
  return out + ')'.repeat(depth);
}

export function normalizeIngredients(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  text = fixOcrSlips(text);
  text = text.replace(HEADER, '');

  const lines = text.split('\n').filter((l) => l.trim() !== '');
  if (!lines.length) return '';
  const mode = detectMode(lines);

  let out = '';
  let depth = 0;
  lines.forEach((rawLine, i) => {
    const isBulleted = BULLET.test(rawLine);
    const line = stripLine(rawLine).replace(HEADER, '');
    if (!line) return;
    const isSection = SECTION_LINE.test(line);

    if (i > 0 && out) {
      const prev = out.trimEnd();
      if (depth > 0) {
        out = prev + ' ';
      } else if (isSection) {
        out = prev.replace(/[,;]$/, '') + '; ';
      } else if (SEPARATOR_END.test(prev) || /^[(&)]/.test(line) || /^and\b/i.test(line)) {
        out = prev + ' ';
      } else if (mode === 'paragraph') {
        out = prev + ' ';
      } else if (mode === 'bullets' && !isBulleted) {
        out = prev + ' '; // continuation of a wrapped bullet item
      } else {
        out = prev + ', ';
      }
    }
    out += line;
    for (const ch of line) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    }
    if (isSection) out += ' ';
  });

  return balanceParens(out)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;)\]])/g, '$1')
    .replace(/([([])\s+/g, '$1')
    .replace(/([,;])(?=\S)/g, '$1 ')
    .replace(/,\s*,+/g, ',')
    .replace(/;\s*[,;]+/g, ';')
    .replace(/:\s*[,;]\s*/g, ': ')
    .replace(/^[\s,;.]+|[\s,;.]+$/g, '')
    .trim();
}

export default normalizeIngredients;
