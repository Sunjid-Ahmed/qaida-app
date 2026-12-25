// Latin transliteration (Quran.com word transliteration) -> Bangla-script
// pronunciation helper. Ported from qaida-phase3 lib/banglaPronunciation.js.
//
// ACCURACY RULE: this is a phonetic approximation for beginners, NOT a
// verified transliteration source — the UI must label it as a helper
// (needs qari review). Correct pronunciation comes from the real qari
// audio, never from this converter and never from TTS.

const CONSONANTS: Record<string, string> = {
  sh: "শ", kh: "খ", gh: "গ", th: "ছ", dh: "য", ch: "চ",
  b: "ব", t: "ত", "ṭ": "ত", d: "দ", "ḍ": "দ", s: "স", "ṣ": "স",
  z: "য", "ẓ": "য", r: "র", l: "ল", m: "ম", n: "ন", f: "ফ",
  q: "ক", k: "ক", j: "জ", "ḥ": "হ", h: "হ", g: "গ", p: "প", v: "ভ",
};
const VOWEL_SIGN: Record<string, string> = {
  a: "া", "ā": "া", i: "ি", "ī": "ী", u: "ু", "ū": "ূ", e: "ে", o: "ো",
};
const VOWEL_INDEP: Record<string, string> = {
  a: "আ", "ā": "আ", i: "ই", "ī": "ঈ", u: "উ", "ū": "ঊ", e: "এ", o: "ও",
};
const isVowel = (c: string): boolean => c in VOWEL_SIGN;

// Whole-word special cases (Allah and common particles)
const SPECIAL: Record<string, string> = {
  "l-lahi": "আল্লাহি", "l-lahu": "আল্লাহু", "l-laha": "আল্লাহা",
  allahi: "আল্লাহি", allahu: "আল্লাহু", allaha: "আল্লাহা",
  "allāhi": "আল্লাহি", "allāhu": "আল্লাহু", "allāha": "আল্লাহা",
  lillahi: "লিল্লাহি", "lillāhi": "লিল্লাহি",
  "iyyāka": "ইয়্যাকা", "wa-iyyāka": "ওয়া ইয়্যাকা",
};

type Token = { type: "c" | "v" | "glide" | "ayn"; v: string };

function tokenize(s: string): Token[] {
  const toks: Token[] = [];
  for (let i = 0; i < s.length; ) {
    const two = s.slice(i, i + 2);
    if (CONSONANTS[two]) { toks.push({ type: "c", v: two }); i += 2; continue; }
    const c = s[i];
    if (isVowel(c)) toks.push({ type: "v", v: c });
    else if (c === "w" || c === "y") toks.push({ type: "glide", v: c });
    else if (CONSONANTS[c]) toks.push({ type: "c", v: c });
    else if (c === "ʿ" || c === "ʾ" || c === "'") toks.push({ type: "ayn", v: c });
    i += 1;
  }
  return toks;
}

export function latinToBanglaPronunciation(
  input: string | null | undefined
): string {
  if (!input) return "";
  let s = String(input).toLowerCase().trim().replace(/[’‘`]/g, "'");
  if (SPECIAL[s]) return SPECIAL[s];

  // Assimilated article "l-rahmani" -> আররাহমানি (geminate next consonant)
  let prefix = "";
  if (s.startsWith("l-ʿ") || s.startsWith("l-ʾ")) {
    prefix = "আল";
    s = s.slice(2);
  } else if (s.startsWith("l-")) {
    prefix = "আ";
    s = s.slice(2);
    const two = s.slice(0, 2);
    const first = CONSONANTS[two] ? two : s[0];
    if (first) s = first + s; // double it; first copy gets virama below
  } else if (s.startsWith("al-")) {
    prefix = "আল";
    s = s.slice(3);
  }
  s = s.replace(/-/g, "");

  const toks = tokenize(s);
  let out = prefix;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const next = toks[i + 1];
    if (t.type === "v") {
      // vowel after consonant/glide already consumed as sign; standalone here
      out += VOWEL_INDEP[t.v];
    } else if (t.type === "ayn") {
      if (next && next.type === "v") { out += VOWEL_INDEP[next.v]; i++; }
      else if (t.v === "ʿ" && out) out += "'"; // naʿbudu -> না'বুদু
    } else if (t.type === "glide") {
      if (next && next.type === "v") {
        // wa -> ওয়া, wi -> উই-ish: use য়া/য়ি style after vowel sign base
        out += (t.v === "w" ? "ওয়" : "ইয়") + VOWEL_SIGN[next.v];
        i++;
      } else {
        out += t.v === "w" ? "ও" : "ই"; // diphthong aw/ay approx
      }
    } else {
      // consonant
      if (next && next.type === "v") {
        out += CONSONANTS[t.v] + VOWEL_SIGN[next.v];
        i++;
      } else if (next && next.type === "glide") {
        out += CONSONANTS[t.v]; // glide handled next round as vowel-ish
      } else {
        out += CONSONANTS[t.v] + "্‌"; // virama + ZWNJ: no conjunct, beginner-readable
      }
    }
  }
  // trailing virama looks odd at word end in Bangla uccharon (e.g. মালিকি fine,
  // but ...দ্ -> দ) — keep only if doubled cluster handled; drop final virama
  out = out.replace(/্‌$/, "");
  return out;
}

export interface PronunciationWord {
  /** Pre-computed Bangla-script helper pronunciation, if already attached. */
  banglaPronunciation?: string;
  /** Quran.com Latin transliteration, plain string form. */
  transliteration?: string | { text: string | null } | null;
  char_type_name?: string;
}

/** Bangla helper pronunciation for one word ("" for end markers / no data). */
export function wordBanglaPronunciation(
  word: PronunciationWord | null | undefined
): string {
  if (!word || word.char_type_name === "end") return "";
  if (word.banglaPronunciation) return word.banglaPronunciation;
  const latin =
    typeof word.transliteration === "string"
      ? word.transliteration
      : word.transliteration?.text;
  return latinToBanglaPronunciation(latin);
}

/** Full-ayah Bangla helper pronunciation line, joined from its words. */
export function ayahBanglaPronunciation(
  words: PronunciationWord[] | null | undefined
): string {
  return (words || [])
    .map((w) => wordBanglaPronunciation(w))
    .filter(Boolean)
    .join(" ");
}
