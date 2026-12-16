import { describe, expect, it } from "vitest";
import { tokenizeCode } from "../src/code/highlight.ts";

describe("CSP-compatible class-based syntax highlighter (M01-F02)", () => {
  it("tokenizes Python code deterministically without emitting HTML or inline styles", () => {
    const src = `def step(x, eta):
    # compute gradient
    return x - eta * 2.0`;
    const lines = tokenizeCode(src, "python", [{ match: "eta", termId: "eta" }]);
    expect(lines).toHaveLength(3);

    const line1Kinds = lines[0]?.tokens
      .filter((t) => t.text.trim() !== "")
      .map((t) => [t.text, t.kind, t.termId]);
    expect(line1Kinds?.[0]).toEqual(["def", "keyword", undefined]);
    expect(line1Kinds?.[1]).toEqual(["step", "function", undefined]);
    expect(lines[0]?.tokens.find((t) => t.text === "eta")?.termId).toBe("eta");

    expect(lines[1]?.tokens.some((t) => t.kind === "comment")).toBe(true);
    expect(lines[2]?.tokens.some((t) => t.kind === "number" && t.text === "2.0")).toBe(true);

    // Must never inject style= attributes or raw HTML tags into token strings
    const reconstructed = lines.map((l) => l.tokens.map((t) => t.text).join("")).join("\n");
    expect(reconstructed).toBe(src);
  });

  it("does not link terms inside comments or string literals", () => {
    const lines = tokenizeCode('label = "eta" # eta', "python", [{ match: "eta", termId: "eta" }]);
    const linked = lines[0]?.tokens.filter((t) => t.termId === "eta") ?? [];
    expect(linked).toHaveLength(0);
  });

  it("preserves untrusted angle brackets literally as plain token text", () => {
    const payload = 'x = "<script>alert(1)</script>"';
    const lines = tokenizeCode(payload, "typescript");
    const strTok = lines[0]?.tokens.find((t) => t.kind === "string");
    expect(strTok?.text).toBe('"<script>alert(1)</script>"');
  });
});
