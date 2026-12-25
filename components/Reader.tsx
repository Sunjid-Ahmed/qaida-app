"use client";
import { useEffect, useRef, useState } from "react";
import {
  fetchPara, fetchSurah, parseTajweed, wordAudioUrl,
  RECITER_NAME, type Verse, type Word,
} from "@/lib/quran";
import { loadProgress, saveProgress, touchStreak } from "@/lib/store";

export default function Reader({ mode, id, title }: { mode: "surah" | "para"; id: number; title: string }) {
  const [verses, setVerses] = useState<Verse[]>([]);
  const [translator, setTranslator] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState<string | null>(null);
  const [repeat, setRepeat] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [autoplay, setAutoplay] = useState(false);
  const [showTajweed, setShowTajweed] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [wordInfo, setWordInfo] = useState<{ key: string; word: Word } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stateRef = useRef({ repeat, autoplay, verses });
  stateRef.current = { repeat, autoplay, verses };

  useEffect(() => {
    setBookmarks(loadProgress().bookmarks);
    (mode === "surah" ? fetchSurah(id) : fetchPara(id))
      .then(({ verses, translator }) => {
        setVerses(verses);
        setTranslator(translator);
        const p = touchStreak(loadProgress());
        p.lastRead = mode === "surah" ? `/surah/${id}` : `/para/${id}`;
        saveProgress(p);
      })
      .catch(() => setError("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন। কুরআনের পাঠ লাইভ API থেকে আসে।"))
      .finally(() => setLoading(false));
  }, [mode, id]);

  function playVerse(v: Verse, timesLeft?: number) {
    if (!v.audioUrl) return;
    const left = timesLeft ?? stateRef.current.repeat;
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = v.audioUrl;
    audio.playbackRate = speed;
    setPlaying(v.verse_key);
    audio.onended = () => {
      if (left > 1) return playVerse(v, left - 1);
      setPlaying(null);
      if (stateRef.current.autoplay) {
        const idx = stateRef.current.verses.findIndex((x) => x.verse_key === v.verse_key);
        const next = stateRef.current.verses[idx + 1];
        if (next) playVerse(next);
      }
    };
    audio.play().catch(() => setPlaying(null));
  }
  function stop() {
    audioRef.current?.pause();
    setPlaying(null);
  }
  function playWord(key: string, w: Word) {
    setWordInfo({ key, word: w });
    const url = wordAudioUrl(w);
    if (url) new Audio(url).play().catch(() => {});
  }
  function toggleBookmark(key: string) {
    const p = loadProgress();
    p.bookmarks = p.bookmarks.includes(key)
      ? p.bookmarks.filter((b) => b !== key)
      : [...p.bookmarks, key];
    saveProgress(p);
    setBookmarks(p.bookmarks);
  }

  if (loading) return <p className="py-10 text-center">লোড হচ্ছে…</p>;
  if (error) return <p className="card text-center text-red-600">{error}</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-stone-500">
        তিলাওয়াত: {RECITER_NAME} • অনুবাদ: {translator}
      </p>

      <div className="card sticky top-16 z-10 mt-4 flex flex-wrap items-center gap-2 text-sm">
        <button className="btn" onClick={() => verses[0] && playVerse(verses[0])}>▶ শুরু থেকে শুনুন</button>
        <button className="btn-ghost" onClick={stop}>⏹ থামুন</button>
        <label>পুনরাবৃত্তি{" "}
          <select className="rounded border bg-transparent p-1" value={repeat} onChange={(e) => setRepeat(Number(e.target.value))}>
            {[1, 3, 5, 10].map((n) => <option key={n} value={n}>{n} বার</option>)}
          </select>
        </label>
        <label>গতি{" "}
          <select className="rounded border bg-transparent p-1" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            <option value={0.5}>ধীর (০.৫×)</option>
            <option value={0.75}>০.৭৫×</option>
            <option value={1}>স্বাভাবিক (১×)</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)} /> অটো-প্লে
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showTajweed} onChange={(e) => setShowTajweed(e.target.checked)} /> তাজভীদ রঙ
        </label>
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={showTranslation} onChange={(e) => setShowTranslation(e.target.checked)} /> অনুবাদ
        </label>
      </div>
      <p className="mt-2 text-xs text-stone-500">টিপস: যেকোনো আরবি শব্দে ট্যাপ করলে সেই শব্দের উচ্চারণ শুনতে পারবেন।</p>

      <div className="mt-4 space-y-4">
        {verses.map((v) => (
          <article key={v.verse_key} className={`card ${playing === v.verse_key ? "ring-2 ring-brand" : ""}`}>
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <span className="rounded-full bg-brand-light px-2 py-0.5 font-semibold text-brand-dark dark:bg-brand-dark dark:text-brand-light">
                {v.verse_key}
              </span>
              <span className="flex-1" />
              <button className="btn-ghost" onClick={() => (playing === v.verse_key ? stop() : playVerse(v))}>
                {playing === v.verse_key ? "⏸ থামুন" : "▶ আয়াত শুনুন"}
              </button>
              <button className="btn-ghost" aria-label="বুকমার্ক" onClick={() => toggleBookmark(v.verse_key)}>
                {bookmarks.includes(v.verse_key) ? "🔖" : "🏷️"}
              </button>
            </div>

            {showTajweed && v.tajweed ? (
              <p className="arabic mt-2 text-right text-3xl" dir="rtl">
                {parseTajweed(v.tajweed).map((s, i) => (
                  <span key={i} style={s.color ? { color: s.color } : undefined}>{s.text}</span>
                ))}
              </p>
            ) : (
              <p className="arabic mt-2 text-right text-3xl" dir="rtl">
                {v.words.length
                  ? v.words.map((w) => (
                      <button
                        key={w.id}
                        className="mx-0.5 rounded px-0.5 hover:bg-brand-light dark:hover:bg-brand-dark"
                        onClick={() => w.char_type_name === "word" && playWord(v.verse_key, w)}
                      >
                        {w.text_indopak}
                      </button>
                    ))
                  : v.text_indopak}
              </p>
            )}

            {wordInfo?.key === v.verse_key && (
              <p className="mt-2 rounded-lg bg-stone-100 dark:bg-stone-800 p-2 text-sm">
                <span className="arabic text-xl">{wordInfo.word.text_indopak}</span>
                {" — "}{wordInfo.word.translation?.text}
                {wordInfo.word.transliteration?.text ? ` (${wordInfo.word.transliteration.text})` : ""}
              </p>
            )}
            {showTranslation && <p className="mt-2 leading-relaxed">{v.translation}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}
