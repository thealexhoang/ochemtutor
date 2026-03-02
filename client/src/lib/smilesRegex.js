/**
 * Heuristic to find SMILES-like substrings in tutor text.
 * Matches sequences of common SMILES characters; we then try to draw and fall back to plain text on failure.
 */
// 1+ SMILES characters (so "O" for water is included)
const SMILES_LIKE = /\b([A-Za-z0-9@\[\]()\.=\#\-\\\/$:*!?+]+)\b/g;

/** Single-letter element symbols that are valid SMILES by themselves (e.g. O = water, C = methane). */
const SINGLE_LETTER_SMILES = /^[BCNOFPSI]$/;

/** Common short English words that match SMILES-like pattern; never treat as SMILES. */
const NOT_SMILES_WORDS = new Set([
  "this", "that", "the", "with", "from", "have", "has", "had", "are", "was", "were",
  "its", "his", "her", "for", "not", "but", "can", "all", "any", "how", "why", "who",
  "what", "when", "than", "then", "been", "into", "more", "some", "only", "each",
  "just", "such", "here", "there", "where", "which", "other", "most", "does", "will",
]);

function looksLikeSmiles(token) {
  if (!token || token.length === 0) return false;
  if (NOT_SMILES_WORDS.has(token.toLowerCase())) return false;
  // Single character: only treat as SMILES if it's a known element (O, C, N, etc.)
  if (token.length === 1) return SINGLE_LETTER_SMILES.test(token);
  const hasLetter = /[A-Za-z]/.test(token);
  const hasSpecial = /[\d\[\]()\.=\#\-]/.test(token);
  // Long tokens without digits/brackets/etc. are likely English words (e.g. "oxygen", "valence")
  if (token.length > 4 && !hasSpecial) return false;
  return hasLetter && (hasSpecial || token.length >= 2);
}

/**
 * Split message content into segments: { type: 'text'|'smiles', value: string }[]
 * @param {string} text
 * @returns {{ type: string, value: string }[]}
 */
export function segmentMessage(text) {
  if (!text || typeof text !== "string") return [{ type: "text", value: text || "" }];
  const segments = [];
  let lastEnd = 0;
  let m;
  SMILES_LIKE.lastIndex = 0;
  while ((m = SMILES_LIKE.exec(text)) !== null) {
    const candidate = m[1];
    if (!looksLikeSmiles(candidate)) continue;
    if (m.index > lastEnd) {
      segments.push({ type: "text", value: text.slice(lastEnd, m.index) });
    }
    segments.push({ type: "smiles", value: candidate });
    lastEnd = m.index + candidate.length;
  }
  if (lastEnd < text.length) {
    segments.push({ type: "text", value: text.slice(lastEnd) });
  }
  return segments.length ? segments : [{ type: "text", value: text }];
}
