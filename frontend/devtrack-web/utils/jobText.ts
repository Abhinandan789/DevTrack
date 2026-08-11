/**
 * Text cleaning for job feed content. Job boards ship HTML with HTML
 * entities and "UTF-8 bytes decoded as CP1252" mojibake; these helpers
 * turn that into display-ready text.
 */

/** CP1252 code points (0x80-0x9F) that don't equal their raw byte value. */
const CP1252_SPECIAL_BYTES: Record<string, number> = {
  "\u20ac": 0x80,
  "\u201a": 0x82,
  "\u0192": 0x83,
  "\u201e": 0x84,
  "\u2026": 0x85,
  "\u2020": 0x86,
  "\u2021": 0x87,
  "\u02c6": 0x88,
  "\u2030": 0x89,
  "\u0160": 0x8a,
  "\u2039": 0x8b,
  "\u0152": 0x8c,
  "\u017d": 0x8e,
  "\u2018": 0x91,
  "\u2019": 0x92,
  "\u201c": 0x93,
  "\u201d": 0x94,
  "\u2022": 0x95,
  "\u2013": 0x96,
  "\u2014": 0x97,
  "\u02dc": 0x98,
  "\u2122": 0x99,
  "\u0161": 0x9a,
  "\u203a": 0x9b,
  "\u0153": 0x9c,
  "\u017e": 0x9e,
  "\u0178": 0x9f,
};

/**
 * Reverses the "UTF-8 bytes decoded as Latin-1/CP1252" mojibake, e.g.
 * "Itâ€™s" → "It's". Handles both variants: CP1252 (0x80-0x9F become €, ™,
 * quotes, …) and plain Latin-1 (0x80-0x9F stay as C1 control chars). Only
 * fires on a strong signature so legit text (French "café", salaries "€60k")
 * is never touched.
 */
export function fixMojibake(value: string) {
  if (!hasMojibakeSignature(value)) {
    return value;
  }

  const bytes: number[] = [];

  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;

    if (code < 0x80) {
      bytes.push(code);
      continue;
    }

    const special = CP1252_SPECIAL_BYTES[ch];
    if (special !== undefined) {
      bytes.push(special);
      continue;
    }

    if (code <= 0xff) {
      bytes.push(code);
      continue;
    }

    // A character with no byte mapping — this is not the misdecode pattern.
    return value;
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(bytes),
    );
  } catch {
    return value;
  }
}

function hasMojibakeSignature(value: string) {
  // Strong single characters from misread UTF-8 lead bytes (0xC2/0xC3),
  // and the CP1252 pair "â€" (0xE2 0x80).
  if (value.includes("Ã") || value.includes("Â") || value.includes("â€")) {
    return true;
  }

  // Latin-1 misdecode: 0xE2 ('â') followed by a C1 control char (0x80-0x9F).
  return /â[\u0080-\u009f]/.test(value);
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "'",
  rsquo: "'",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  bull: "•",
  copy: "©",
  reg: "®",
  trade: "™",
  euro: "€",
};

const HTML_ENTITY_RE = /&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g;

export function decodeHtmlEntities(value: string) {
  return value.replace(HTML_ENTITY_RE, (match, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10);

      if (Number.isNaN(code)) {
        return match;
      }

      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }

    return NAMED_HTML_ENTITIES[entity] ?? match;
  });
}

/** Clean long text (descriptions): tags, markdown markers, entities, mojibake. */
export function stripHtml(value?: string | null) {
  if (!value) {
    return "";
  }

  return fixMojibake(
    decodeHtmlEntities(
      value
        .replace(/<[^>]*>/g, " ")
        .replace(/\*\*|__|~~/g, "")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"),
    ),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Clean short fields (title, company, location, tags): entities + mojibake. */
export function cleanField(value?: string | null) {
  if (!value) {
    return "";
  }

  return fixMojibake(decodeHtmlEntities(value)).replace(/\s+/g, " ").trim();
}
