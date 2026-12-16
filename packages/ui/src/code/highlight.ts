/**
 * CSP-compatible, zero-dependency, class-based syntax highlighter (resolves M01-F02).
 *
 * Emits plain token objects rendered as `<span class="tf-tok-*">` with ZERO inline
 * `style` attributes, compatible with strict `style-src 'self'` CSP policies.
 * Supports linked term annotations (`termId`) connecting code tokens to equations and marks.
 */

export type CodeLanguage = "python" | "typescript" | "plain";

export type TokenKind =
  "plain" | "keyword" | "function" | "number" | "string" | "comment" | "operator";

export interface CodeToken {
  readonly offset: number;
  readonly text: string;
  readonly kind: TokenKind;
  readonly termId?: string;
}

export interface HighlightedLine {
  readonly lineNumber: number;
  readonly tokens: readonly CodeToken[];
}

export interface TermLinkRule {
  /** Exact identifier or symbol substring to annotate with `termId`. */
  readonly match: string;
  readonly termId: string;
  /** Optional 1-based line restriction. */
  readonly line?: number;
}

const PY_KEYWORDS = new Set([
  "def",
  "return",
  "for",
  "in",
  "if",
  "else",
  "elif",
  "while",
  "import",
  "from",
  "as",
  "class",
  "and",
  "or",
  "not",
  "True",
  "False",
  "None",
  "break",
  "continue",
  "pass",
  "range",
]);

const TS_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "function",
  "return",
  "for",
  "of",
  "in",
  "if",
  "else",
  "while",
  "import",
  "export",
  "from",
  "type",
  "interface",
  "readonly",
  "true",
  "false",
  "null",
  "undefined",
  "new",
]);

function tokenizeRawLine(line: string, lang: CodeLanguage): CodeToken[] {
  if (lang === "plain") return [{ offset: 0, text: line, kind: "plain" }];
  const keywords = lang === "python" ? PY_KEYWORDS : TS_KEYWORDS;
  const commentStart = lang === "python" ? "#" : "//";
  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < line.length) {
    // Line comment
    if (line.startsWith(commentStart, i)) {
      tokens.push({ offset: i, text: line.slice(i), kind: "comment" });
      break;
    }

    const ch = line[i] ?? "";

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /\s/.test(line[j] ?? "")) j++;
      tokens.push({ offset: i, text: line.slice(i, j), kind: "plain" });
      i = j;
      continue;
    }

    // String literal (single or double quotes)
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\" && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === ch) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ offset: i, text: line.slice(i, j), kind: "string" });
      i = j;
      continue;
    }

    // Numeric literal (including decimals & scientific notation)
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9._eE+-]/.test(line[j] ?? "")) {
        const c = line[j] ?? "";
        if ((c === "+" || c === "-") && line[j - 1] !== "e" && line[j - 1] !== "E") break;
        j++;
      }
      tokens.push({ offset: i, text: line.slice(i, j), kind: "number" });
      i = j;
      continue;
    }

    // Identifier or keyword or function call
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j] ?? "")) j++;
      const word = line.slice(i, j);
      const nextNonSpace = line.slice(j).trimStart()[0];
      let kind: TokenKind = "plain";
      if (keywords.has(word)) kind = "keyword";
      else if (nextNonSpace === "(") kind = "function";
      tokens.push({ offset: i, text: word, kind });
      i = j;
      continue;
    }

    // Operators and punctuation
    if (/[+\-*/%=<>!&|^~:.,()[\]{}]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[=<>!&|*/+-]/.test(line[j] ?? "") && j - i < 3) j++;
      tokens.push({ offset: i, text: line.slice(i, j), kind: "operator" });
      i = j;
      continue;
    }

    tokens.push({ offset: i, text: ch, kind: "plain" });
    i++;
  }

  return tokens;
}

function attachTermLinks(
  tokens: readonly CodeToken[],
  lineNumber: number,
  termLinks: readonly TermLinkRule[],
): CodeToken[] {
  const activeRules = termLinks.filter((r) => r.line === undefined || r.line === lineNumber);
  if (activeRules.length === 0) return [...tokens];

  return tokens.map((tok) => {
    if (tok.kind === "comment" || tok.kind === "string") return tok;
    const rule = activeRules.find((r) => tok.text === r.match);
    return rule ? { ...tok, termId: rule.termId } : tok;
  });
}

export function tokenizeCode(
  source: string,
  language: CodeLanguage,
  termLinks: readonly TermLinkRule[] = [],
): HighlightedLine[] {
  const rawLines = source.replace(/\r\n/g, "\n").split("\n");
  return rawLines.map((line, idx) => {
    const lineNumber = idx + 1;
    const rawTokens = tokenizeRawLine(line, language);
    return {
      lineNumber,
      tokens: attachTermLinks(rawTokens, lineNumber, termLinks),
    };
  });
}
