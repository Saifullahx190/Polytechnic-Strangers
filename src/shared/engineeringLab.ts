/**
 * Live Collaborative Codepad & Interactive Digital Logic-Gate Circuit Engine
 *
 * Security & Correctness Guarantees:
 * - Codepad enforces strict 4 KB (4,096 UTF-8 bytes) payload cap, allowlisted languages,
 *   and pure O(n) single-pass tokenization into safe text spans (ZERO eval/HTML injection).
 * - Digital Logic-Gate engine implements exact IEEE/BTEB boolean algebra for all 7 standard
 *   Diploma EEE/CST gates (AND, OR, NAND, NOR, XOR, XNOR, NOT) in 2-input & 3-input modes.
 */

export const CODEPAD_LANGUAGES = ['c', 'python', 'javascript', 'html'] as const;
export type CodepadLanguage = (typeof CODEPAD_LANGUAGES)[number];

export const CODEPAD_MAX_BYTES = 4_096;
export const CODEPAD_MAX_LINES = 180;

export interface CodepadState {
  language: CodepadLanguage;
  code: string;
  revision: number;
}

export const CODEPAD_STARTER_SNIPPETS: Record<CodepadLanguage, string> = {
  c: `#include <stdio.h>

int main(void) {
    // BTEB C Lab: Sum of first N numbers
    int n = 10, sum = 0;
    for (int i = 1; i <= n; i++) {
        sum += i;
    }
    printf("Sum = %d\\n", sum);
    return 0;
}`,
  python: `# BTEB CST / DUET Prep: Grade Calculator
def get_gpa(marks: int) -> float:
    if marks >= 80:
        return 4.00
    if marks >= 70:
        return 3.50
    return 3.00

print("GPA:", get_gpa(82))`,
  javascript: `// Polytechnic Study Lab: Ohm's Law Helper
function calcCurrent(voltage, resistance) {
  if (resistance <= 0) return 0;
  return Number((voltage / resistance).toFixed(3));
}

const amps = calcCurrent(12, 470);
console.log("Current (A):", amps);`,
  html: `<!-- Safe Preview Snippet (Plain Text Only) -->
<section class="card">
  <h1>Polytechnic Lab Note</h1>
  <p>Digital Electronics &amp; Web Design</p>
</section>`,
};

export const INITIAL_CODEPAD_STATE: CodepadState = {
  language: 'c',
  code: CODEPAD_STARTER_SNIPPETS.c,
  revision: 0,
};

export type CodeTokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'tag'
  | 'attr'
  | 'operator';

export interface CodeToken {
  kind: CodeTokenKind;
  text: string;
}

const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(text: string): number {
  return utf8Encoder.encode(text).byteLength;
}

/**
 * Strips NUL, non-printable C0 control chars (keeping \n and \t), and BiDi override chars,
 * normalizes CRLF -> LF, and trims safely to <= CODEPAD_MAX_BYTES UTF-8 bytes.
 */
export function sanitizeCodepadText(raw: string): string {
  const cleaned = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '');

  if (getUtf8ByteLength(cleaned) <= CODEPAD_MAX_BYTES) {
    return cleaned;
  }

  // Binary-search safe UTF-16 boundary whose UTF-8 byte length is <= CODEPAD_MAX_BYTES
  let low = 0;
  let high = cleaned.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (getUtf8ByteLength(cleaned.slice(0, mid)) <= CODEPAD_MAX_BYTES) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return cleaned.slice(0, low);
}

export function isValidCodepadLanguage(raw: unknown): raw is CodepadLanguage {
  return (
    typeof raw === 'string' &&
    (CODEPAD_LANGUAGES as readonly string[]).includes(raw)
  );
}

/**
 * Strictly validates an untrusted Codepad sync payload from WebRTC or WebSocket.
 * Rejects invalid languages, non-string code, or payloads exceeding 4,096 UTF-8 bytes.
 */
export function validateCodepadPayload(raw: unknown): CodepadState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (!isValidCodepadLanguage(obj.language)) return null;
  if (typeof obj.code !== 'string') return null;

  const normalized = obj.code
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '');

  if (getUtf8ByteLength(normalized) > CODEPAD_MAX_BYTES) {
    return null;
  }

  const lineCount = normalized.split('\n').length;
  if (lineCount > CODEPAD_MAX_LINES) {
    return null;
  }

  const revision =
    typeof obj.revision === 'number' &&
    Number.isInteger(obj.revision) &&
    obj.revision >= 0 &&
    obj.revision <= 1_000_000
      ? obj.revision
      : 0;

  return {
    language: obj.language,
    code: normalized,
    revision,
  };
}

const KEYWORDS_BY_LANG: Record<Exclude<CodepadLanguage, 'html'>, ReadonlySet<string>> = {
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do',
    'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if',
    'int', 'long', 'register', 'return', 'short', 'signed', 'sizeof',
    'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
    'volatile', 'while', 'printf', 'scanf', 'include', 'define',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue',
    'def', 'del', 'elif', 'else', 'except', 'False', 'finally', 'for',
    'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'None',
    'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'True', 'try',
    'while', 'with', 'yield', 'print', 'range', 'len', 'int', 'float', 'str',
  ]),
  javascript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'default', 'delete', 'do', 'else', 'export', 'extends', 'false', 'finally',
    'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
    'null', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw',
    'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while', 'console',
    'Number', 'Math', 'Array', 'Object', 'String',
  ]),
};

function isWordStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isWordChar(ch: string): boolean {
  return isWordStart(ch) || (ch >= '0' && ch <= '9');
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

/**
 * Pure, linear-time O(n) syntax tokenizer returning safe text tokens for React spans.
 * Guarantees ZERO HTML string generation, ZERO regex catastrophic backtracking,
 * and exact round-trip preservation: `tokens.map(t => t.text).join('') === line`.
 */
export function tokenizeCodeLine(line: string, language: CodepadLanguage): CodeToken[] {
  if (line.length === 0) return [];

  if (language === 'html') {
    return tokenizeHtmlLine(line);
  }

  const keywords = KEYWORDS_BY_LANG[language];
  const tokens: CodeToken[] = [];
  let i = 0;

  const push = (kind: CodeTokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      tokens.push({ kind, text });
    }
  };

  while (i < line.length) {
    const ch = line[i];
    const next = line[i + 1] ?? '';

    // Line comments: // (C/JS), # (Python), or C preprocessor #include
    if ((language === 'c' || language === 'javascript') && ch === '/' && next === '/') {
      push('comment', line.slice(i));
      break;
    }
    if (language === 'c' && ch === '/' && next === '*') {
      const end = line.indexOf('*/', i + 2);
      if (end === -1) {
        push('comment', line.slice(i));
        break;
      }
      push('comment', line.slice(i, end + 2));
      i = end + 2;
      continue;
    }
    if (language === 'python' && ch === '#') {
      push('comment', line.slice(i));
      break;
    }
    if (language === 'c' && ch === '#') {
      let end = i + 1;
      while (end < line.length && isWordChar(line[end])) end += 1;
      push('keyword', line.slice(i, end));
      i = end;
      continue;
    }

    // String literals (", ', `)
    if (ch === '"' || ch === "'" || (language === 'javascript' && ch === '`')) {
      const quote = ch;
      let end = i + 1;
      while (end < line.length) {
        if (line[end] === '\\' && end + 1 < line.length) {
          end += 2;
          continue;
        }
        if (line[end] === quote) {
          end += 1;
          break;
        }
        end += 1;
      }
      push('string', line.slice(i, end));
      i = end;
      continue;
    }

    // Numeric literals
    if (isDigit(ch)) {
      let end = i + 1;
      while (
        end < line.length &&
        (isDigit(line[end]) || line[end] === '.' || line[end] === 'x' || line[end] === 'X' || (line[end] >= 'a' && line[end] <= 'f') || (line[end] >= 'A' && line[end] <= 'F'))
      ) {
        end += 1;
      }
      push('number', line.slice(i, end));
      i = end;
      continue;
    }

    // Identifiers & keywords
    if (isWordStart(ch)) {
      let end = i + 1;
      while (end < line.length && isWordChar(line[end])) end += 1;
      const word = line.slice(i, end);
      push(keywords.has(word) ? 'keyword' : 'plain', word);
      i = end;
      continue;
    }

    // Operators & punctuation
    if ('=+-*/%<>!&|^~?:'.includes(ch)) {
      push('operator', ch);
      i += 1;
      continue;
    }

    push('plain', ch);
    i += 1;
  }

  return tokens;
}

function tokenizeHtmlLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;

  const push = (kind: CodeTokenKind, text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += text;
    } else {
      tokens.push({ kind, text });
    }
  };

  while (i < line.length) {
    if (line.startsWith('<!--', i)) {
      const end = line.indexOf('-->', i + 4);
      if (end === -1) {
        push('comment', line.slice(i));
        break;
      }
      push('comment', line.slice(i, end + 3));
      i = end + 3;
      continue;
    }

    if (line[i] === '<') {
      const closeIdx = line.indexOf('>', i + 1);
      const tagSlice = closeIdx === -1 ? line.slice(i) : line.slice(i, closeIdx + 1);
      // Sub-scan inside angle brackets safely
      let j = 0;
      push('operator', '<');
      j += 1;
      if (tagSlice[j] === '/' || tagSlice[j] === '!') {
        push('operator', tagSlice[j]);
        j += 1;
      }
      const nameStart = j;
      while (j < tagSlice.length && /[A-Za-z0-9_-]/.test(tagSlice[j])) j += 1;
      if (j > nameStart) {
        push('tag', tagSlice.slice(nameStart, j));
      }
      while (j < tagSlice.length) {
        const c = tagSlice[j];
        if (c === '>' || (c === '/' && tagSlice[j + 1] === '>')) {
          push('operator', tagSlice.slice(j));
          break;
        }
        if (c === '"' || c === "'") {
          const q = c;
          let end = j + 1;
          while (end < tagSlice.length && tagSlice[end] !== q) end += 1;
          if (end < tagSlice.length) end += 1;
          push('string', tagSlice.slice(j, end));
          j = end;
          continue;
        }
        if (/[A-Za-z_-]/.test(c)) {
          let end = j + 1;
          while (end < tagSlice.length && /[A-Za-z0-9_:-]/.test(tagSlice[end])) end += 1;
          push('attr', tagSlice.slice(j, end));
          j = end;
          continue;
        }
        if (c === '=') {
          push('operator', '=');
          j += 1;
          continue;
        }
        push('plain', c);
        j += 1;
      }
      i = closeIdx === -1 ? line.length : closeIdx + 1;
      continue;
    }

    const nextTag = line.indexOf('<', i);
    if (nextTag === -1) {
      push('plain', line.slice(i));
      break;
    }
    push('plain', line.slice(i, nextTag));
    i = nextTag;
  }

  return tokens;
}

// ---------------------------------------------------------------------------
// Interactive Digital Logic-Gate Circuit Sandbox Engine (Diploma EEE / CST)
// ---------------------------------------------------------------------------

export const LOGIC_GATES = [
  'AND',
  'OR',
  'NAND',
  'NOR',
  'XOR',
  'XNOR',
  'NOT',
] as const;

export type LogicGateType = (typeof LOGIC_GATES)[number];
export type LogicInputCount = 2 | 3;

export interface LogicLabState {
  gate: LogicGateType;
  inputCount: LogicInputCount;
  inputs: [boolean, boolean, boolean];
  revision: number;
}

export const INITIAL_LOGIC_LAB_STATE: LogicLabState = {
  gate: 'NAND',
  inputCount: 2,
  inputs: [true, false, false],
  revision: 0,
};

export interface LogicGateMetadata {
  gate: LogicGateType;
  icCode: string;
  formula2: string;
  formula3: string;
  descEn: string;
  descBn: string;
}

export const LOGIC_GATE_METADATA: Record<LogicGateType, LogicGateMetadata> = {
  AND: {
    gate: 'AND',
    icCode: 'IC 7408',
    formula2: 'Y = A · B',
    formula3: 'Y = A · B · C',
    descEn: 'Output HIGH (1) only when all active inputs are HIGH (1).',
    descBn: 'সব ইনপুট 1 হলেই কেবল আউটপুট 1 (HIGH) হবে।',
  },
  OR: {
    gate: 'OR',
    icCode: 'IC 7432',
    formula2: 'Y = A + B',
    formula3: 'Y = A + B + C',
    descEn: 'Output HIGH (1) whenever at least one active input is HIGH (1).',
    descBn: 'যেকোনো একটি ইনপুট 1 হলেই আউটপুট 1 (HIGH) হবে।',
  },
  NAND: {
    gate: 'NAND',
    icCode: 'IC 7400',
    formula2: 'Y = (A · B)′',
    formula3: 'Y = (A · B · C)′',
    descEn: 'Universal gate: LOW (0) only when all active inputs are HIGH (1).',
    descBn: 'ইউনিভার্সাল গেট: সব ইনপুট 1 হলে আউটপুট 0, বাকি সব ক্ষেত্রে 1।',
  },
  NOR: {
    gate: 'NOR',
    icCode: 'IC 7402',
    formula2: 'Y = (A + B)′',
    formula3: 'Y = (A + B + C)′',
    descEn: 'Universal gate: HIGH (1) only when all active inputs are LOW (0).',
    descBn: 'ইউনিভার্সাল গেট: সব ইনপুট 0 হলেই কেবল আউটপুট 1 হবে।',
  },
  XOR: {
    gate: 'XOR',
    icCode: 'IC 7486',
    formula2: 'Y = A ⊕ B',
    formula3: 'Y = A ⊕ B ⊕ C',
    descEn: 'Odd-parity gate: HIGH (1) when an odd number of inputs are HIGH (1).',
    descBn: 'বিজোড় সংখ্যক ইনপুট 1 হলে আউটপুট 1 (HIGH) হবে।',
  },
  XNOR: {
    gate: 'XNOR',
    icCode: 'IC 74266',
    formula2: 'Y = (A ⊕ B)′',
    formula3: 'Y = (A ⊕ B ⊕ C)′',
    descEn: 'Even-parity / equivalence gate: HIGH (1) when an even number of inputs are 1.',
    descBn: 'জোড় সংখ্যক (বা শূন্য) ইনপুট 1 হলে আউটপুট 1 (HIGH) হবে।',
  },
  NOT: {
    gate: 'NOT',
    icCode: 'IC 7404',
    formula2: 'Y = A′',
    formula3: 'Y = A′',
    descEn: 'Inverter: outputs the exact logical complement of input A.',
    descBn: 'ইনভার্টার গেট: ইনপুট A-এর বিপরীত মান আউটপুট দেয়।',
  },
};

export function isValidLogicGate(raw: unknown): raw is LogicGateType {
  return (
    typeof raw === 'string' &&
    (LOGIC_GATES as readonly string[]).includes(raw)
  );
}

/**
 * Evaluates a standard Diploma Digital Electronics logic gate for 1 (NOT), 2, or 3 inputs.
 */
export function evaluateLogicGate(
  gate: LogicGateType,
  inputs: readonly boolean[],
  inputCount: LogicInputCount = 2,
): boolean {
  const a = Boolean(inputs[0]);
  if (gate === 'NOT') {
    return !a;
  }

  const activeCount = inputCount === 3 ? 3 : 2;
  const activeInputs: boolean[] = [];
  for (let i = 0; i < activeCount; i += 1) {
    activeInputs.push(Boolean(inputs[i]));
  }

  switch (gate) {
    case 'AND':
      return activeInputs.every(Boolean);
    case 'OR':
      return activeInputs.some(Boolean);
    case 'NAND':
      return !activeInputs.every(Boolean);
    case 'NOR':
      return !activeInputs.some(Boolean);
    case 'XOR': {
      let ones = 0;
      for (const v of activeInputs) if (v) ones += 1;
      return ones % 2 === 1;
    }
    case 'XNOR': {
      let ones = 0;
      for (const v of activeInputs) if (v) ones += 1;
      return ones % 2 === 0;
    }
  }
}

export interface TruthTableRow {
  inputs: boolean[];
  output: boolean;
  isActive: boolean;
}

/**
 * Generates the complete truth table for the selected gate & input count
 * (2 rows for NOT, 4 rows for 2-input, 8 rows for 3-input) and marks the active row.
 */
export function generateTruthTable(
  gate: LogicGateType,
  inputCount: LogicInputCount,
  currentInputs: readonly [boolean, boolean, boolean] = [false, false, false],
): TruthTableRow[] {
  const cols = gate === 'NOT' ? 1 : inputCount === 3 ? 3 : 2;
  const totalRows = 1 << cols;
  const rows: TruthTableRow[] = [];

  for (let mask = 0; mask < totalRows; mask += 1) {
    const rowInputs: boolean[] = [];
    for (let bit = cols - 1; bit >= 0; bit -= 1) {
      rowInputs.push(Boolean((mask >> bit) & 1));
    }
    const output = evaluateLogicGate(gate, rowInputs, inputCount);
    let isActive = true;
    for (let c = 0; c < cols; c += 1) {
      if (rowInputs[c] !== Boolean(currentInputs[c])) {
        isActive = false;
        break;
      }
    }
    rows.push({ inputs: rowInputs, output, isActive });
  }

  return rows;
}

/**
 * Strictly validates an untrusted Logic-Gate Sandbox state payload from WebRTC or WebSocket.
 */
export function validateLogicLabPayload(raw: unknown): LogicLabState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  if (!isValidLogicGate(obj.gate)) return null;

  const inputCount: LogicInputCount =
    obj.inputCount === 3 ? 3 : obj.inputCount === 2 ? 2 : 0 as unknown as LogicInputCount;
  if (obj.inputCount !== 2 && obj.inputCount !== 3) return null;

  if (!Array.isArray(obj.inputs) || obj.inputs.length !== 3) return null;
  if (
    typeof obj.inputs[0] !== 'boolean' ||
    typeof obj.inputs[1] !== 'boolean' ||
    typeof obj.inputs[2] !== 'boolean'
  ) {
    return null;
  }

  const revision =
    typeof obj.revision === 'number' &&
    Number.isInteger(obj.revision) &&
    obj.revision >= 0 &&
    obj.revision <= 1_000_000
      ? obj.revision
      : 0;

  return {
    gate: obj.gate,
    inputCount,
    inputs: [obj.inputs[0], obj.inputs[1], obj.inputs[2]],
    revision,
  };
}
