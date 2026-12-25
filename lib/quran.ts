// Quran text / translation / audio — ONLY from verified live APIs at runtime.
// Nothing Quranic is hardcoded or typed from memory in this project.
//
// Verified 2026-12-25 against the live endpoints:
// - GET api.quran.com/api/v4/resources/chapter_reciters
//     -> id 7 = "Mishari Rashid al-`Afasy"  => DEFAULT_RECITER_ID = 7
// - Quran.com Bengali translations list has NO Muhiuddin Khan
//   (161 Taisirul Quran, 162 Rawai Al-bayan, 163 Mujibur Rahman, 213 Abu Bakr Zakaria).
// - AlQuran.cloud edition "bn.bengali" = Muhiuddin Khan (মুহিউদ্দীন খান) — verified
//   via api.alquran.cloud/v1/edition/language/bn. So the Bangla translation
//   comes from AlQuran.cloud, with Quran.com 161 as labelled fallback.
// - IndoPak script: verses fields=text_indopak, word_fields=text_indopak,audio_url
//   (word audio path like "wbw/001_001_001.mp3", served from audio.qurancdn.com).
// - Per-ayah audio: recitations/{reciter}/by_chapter/{id} and by_juz/{id}
//   (url like "Alafasy/mp3/001001.mp3", served from verses.quran.com).
// - Chapter audio + word segments: chapter_recitations/{reciter}/{id}?segments=true
// - Tajweed colour markup: api.alquran.cloud/v1/surah/{id}/quran-tajweed
// - Word-level fields (verified live 2026-12-25, surah 1 + 112): with
//   language=bn & words=true every word carries
//     translation:     { text: "নামে", language_name: "bengali" }   (bn meaning)
//     transliteration: { text: "bis'mi", language_name: "english" } (Latin)
//   even when word_fields is restricted to text_indopak,audio_url.
//   The Bangla-script pronunciation shown under each word is NOT from the
//   API: it is converter-generated from that Latin transliteration
//   (lib/banglaPronunciation.ts) and must stay labelled helper/needs-review.

import {
  ayahBanglaPronunciation,
  wordBanglaPronunciation,
} from "./banglaPronunciation";

export const QURAN_API = "https://api.quran.com/api/v4";
export const ALQURAN_API = "https://api.alquran.cloud/v1";
export const DEFAULT_RECITER_ID = 7; // Mishari Rashid al-Afasy (verified above)
export const RECITER_NAME = "মিশারি রশিদ আল-আফাসি (Mishari Rashid al-Afasy)";
export const TRANSLATOR_NAME = "মুহিউদ্দীন খান (Muhiuddin Khan)";
export const FALLBACK_TRANSLATION_ID = 161; // Taisirul Quran — only if AlQuran.cloud fails
export const FALLBACK_TRANSLATOR_NAME = "তাইসীরুল কুরআন (Tawheed Publication)";

export interface Chapter {
  id: number;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  revelation_place: string;
  translated_name: { name: string };
}
export interface Word {
  id: number;
  position: number;
  char_type_name: string; // "word" | "end" (ayah-end marker)
  text_indopak: string;
  audio_url: string | null;
  /** Quran.com word meaning; Bengali because language=bn (verified above). */
  translation?: { text: string; language_name?: string };
  /** Quran.com Latin transliteration of the word (null for end markers). */
  transliteration?: { text: string | null; language_name?: string };
  /** Convenience copy of translation.text ("" when absent / end marker). */
  meaningBn: string;
  /**
   * Bangla-script pronunciation helper, converter-generated from the Latin
   * transliteration. Helper only — needs qari review; label it in the UI.
   */
  banglaPronunciation: string;
}
export interface Verse {
  id: number;
  verse_number: number;
  verse_key: string;
  text_indopak: string;
  words: Word[];
  translation: string;
  audioUrl: string | null;
  tajweed?: string;
  /** Full-ayah Bangla pronunciation helper line (needs-review, see Word). */
  banglaPronunciation: string;
}

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

export async function fetchChapters(): Promise<Chapter[]> {
  const d = await getJson(`${QURAN_API}/chapters?language=bn`);
  return d.chapters;
}

async function fetchVersesPaged(base: string): Promise<any[]> {
  const out: any[] = [];
  let page = 1;
  for (;;) {
    const d = await getJson(
      `${base}&language=bn&words=true&translations=${FALLBACK_TRANSLATION_ID}` +
        `&fields=text_indopak&word_fields=text_indopak,audio_url&per_page=50&page=${page}`
    );
    out.push(...d.verses);
    if (!d.pagination?.next_page) break;
    page = d.pagination.next_page;
  }
  return out;
}

async function fetchAudioMap(kind: "by_chapter" | "by_juz", id: number) {
  const map = new Map<string, string>();
  let page = 1;
  for (;;) {
    const d = await getJson(
      `${QURAN_API}/recitations/${DEFAULT_RECITER_ID}/${kind}/${id}?per_page=300&page=${page}`
    );
    for (const a of d.audio_files) map.set(a.verse_key, `https://verses.quran.com/${a.url}`);
    if (!d.pagination?.next_page) break;
    page = d.pagination.next_page;
  }
  return map;
}

// Muhiuddin Khan translation (AlQuran.cloud). Returns verse_key -> text.
async function fetchMuhiuddinKhan(chapterId: number) {
  const map = new Map<string, string>();
  try {
    const d = await getJson(`${ALQURAN_API}/surah/${chapterId}/bn.bengali`);
    for (const a of d.data.ayahs) map.set(`${chapterId}:${a.numberInSurah}`, a.text);
  } catch {
    /* fallback translation from Quran.com is used instead */
  }
  return map;
}

async function fetchTajweed(chapterId: number) {
  const map = new Map<string, string>();
  try {
    const d = await getJson(`${ALQURAN_API}/surah/${chapterId}/quran-tajweed`);
    for (const a of d.data.ayahs) map.set(`${chapterId}:${a.numberInSurah}`, a.text);
  } catch {
    /* tajweed toggle simply shows plain text */
  }
  return map;
}

function enrichWord(w: any): Word {
  const word: Word = {
    id: w.id,
    position: w.position,
    char_type_name: w.char_type_name,
    text_indopak: w.text_indopak,
    audio_url: w.audio_url ?? null,
    translation: w.translation,
    transliteration: w.transliteration,
    meaningBn: w.char_type_name === "word" ? w.translation?.text ?? "" : "",
    banglaPronunciation: "",
  };
  word.banglaPronunciation = wordBanglaPronunciation(word);
  return word;
}

function merge(raw: any[], audio: Map<string, string>, mk: Map<string, string>, tj: Map<string, string>): Verse[] {
  return raw.map((v) => {
    const words: Word[] = (v.words ?? []).map(enrichWord);
    return {
      id: v.id,
      verse_number: v.verse_number,
      verse_key: v.verse_key,
      text_indopak: v.text_indopak,
      words,
      translation: mk.get(v.verse_key) ?? v.translations?.[0]?.text?.replace(/<[^>]+>/g, "") ?? "",
      audioUrl: audio.get(v.verse_key) ?? null,
      tajweed: tj.get(v.verse_key),
      banglaPronunciation: ayahBanglaPronunciation(words),
    };
  });
}

export async function fetchSurah(id: number): Promise<{ verses: Verse[]; translator: string }> {
  const [raw, audio, mk, tj] = await Promise.all([
    fetchVersesPaged(`${QURAN_API}/verses/by_chapter/${id}?`),
    fetchAudioMap("by_chapter", id),
    fetchMuhiuddinKhan(id),
    fetchTajweed(id),
  ]);
  return { verses: merge(raw, audio, mk, tj), translator: mk.size ? TRANSLATOR_NAME : FALLBACK_TRANSLATOR_NAME };
}

export async function fetchPara(juz: number): Promise<{ verses: Verse[]; translator: string }> {
  const raw = await fetchVersesPaged(`${QURAN_API}/verses/by_juz/${juz}?`);
  const chapterIds = [...new Set(raw.map((v) => Number(v.verse_key.split(":")[0])))];
  const [audio, mkMaps, tjMaps] = await Promise.all([
    fetchAudioMap("by_juz", juz),
    Promise.all(chapterIds.map(fetchMuhiuddinKhan)),
    Promise.all(chapterIds.map(fetchTajweed)),
  ]);
  const mk = new Map(mkMaps.flatMap((m) => [...m]));
  const tj = new Map(tjMaps.flatMap((m) => [...m]));
  return { verses: merge(raw, audio, mk, tj), translator: mk.size ? TRANSLATOR_NAME : FALLBACK_TRANSLATOR_NAME };
}

export function wordAudioUrl(w: Word): string | null {
  return w.audio_url ? `https://audio.qurancdn.com/${w.audio_url}` : null;
}

// Parse AlQuran.cloud tajweed markup like: بِسْمِ [h:1[ٱ]للَّهِ [l[ل]رَّ...
// Returns coloured segments. Unknown rules fall back to plain text.
const TAJWEED_COLORS: Record<string, string> = {
  h: "#aaaaaa", // hamzat wasl / silent
  s: "#aaaaaa",
  l: "#aaaaaa", // lam shamsiyyah
  n: "#537fff", // madd normal
  p: "#4050ff", // madd permissible
  m: "#000ebc", // madd necessary
  q: "#dd0008", // qalqalah
  o: "#d33682", // ikhfa / idgham-ish
  c: "#26bffd",
  f: "#a1a1a1",
  w: "#a1a1a1",
  i: "#26bffd",
  a: "#26bffd",
  u: "#26bffd",
  d: "#26bffd",
  b: "#26bffd",
  g: "#ff7e1e", // ghunnah
};
export function parseTajweed(text: string): { text: string; color?: string }[] {
  const out: { text: string; color?: string }[] = [];
  const re = /\[([a-z])(?::\d+)?\[([^\]]*)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[2], color: TAJWEED_COLORS[m[1]] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
