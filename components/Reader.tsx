"use client";
import { useEffect, useRef, useState } from "react";
import {
  fetchPara, fetchSurah, parseTajweed, wordAudioUrl,
  RECITER_NAME, type Verse, type Word,
} from "@/lib/quran";
import { loadProgress, saveProgress, touchStreak } from "@/lib/store";
import DisplayToggles, { useDisplayPrefs } from "@/components/DisplayToggles";

// Surah / Para reader, ported from qaida-phase3 SurahReader + AyahRow.
//
// Accuracy rules: Arabic text, word meaning, translation and all audio
// come from the verified APIs in lib/quran.ts (translator named on
// screen); the Bangla pronunciation under each word/ayah is a
// converter-generated helper and is labelled needs-review. Audio is the
// real qari recording — no TTS anywhere.
//
// Audio model (the phase3 stutter fix): ONE shared <audio> element.
//  - src-guard: only touch `src` when the URL actually changes, so
//    pause/resume and repeats never re-buffer.
//  - pause/resume is instant: same element, src/currentTime untouched.
//  - the next ayah is preloaded in the background while one plays.
export default function Reader({ mode, id, title }: { mode: "surah" | "para"; id: number; title: string }) {
  const [verses, setVerses] = useState<Verse[]>([]);
  const [translator, setTranslator] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [activeWordPos, setActiveWordPos] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [repeat, setRepeat] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [autoplay, setAutoplay] = useState(false);
  const [showTajweed, setShowTajweed] = useState(false);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const prefs = useDisplayPrefs();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const modeRef = useRef<"ayah" | "word">("ayah");
  const repeatsLeftRef = useRef(0);
  // Latest values for event handlers (ended / space key) without re-binding.
  const stateRef = useRef({ repeat, speed, autoplay, verses, currentKey });
  stateRef.current = { repeat, speed, autoplay, verses, currentKey };

  useEffect(() => {
    let active = true;
    setBookmarks(loadProgress().bookmarks);
    (mode === "surah" ? fetchSurah(id) : fetchPara(id))
      .then(({ verses, translator }) => {
        if (!active) return;
        setVerses(verses);
        setTranslator(translator);
        const p = touchStreak(loadProgress());
        p.lastRead = mode === "surah" ? `/surah/${id}` : `/para/${id}`;
        saveProgress(p);
        preloadUrl(verses[0]?.audioUrl);
      })
      .catch(() => {
        if (active)
          setError("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন। কুরআনের পাঠ লাইভ API থেকে আসে।");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      audioRef.current?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, id]);

  // Speed applies to the currently playing ayah immediately, not just next.
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  // Space = instant pause/resume (unless typing / a control has focus).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(tag)) return;
      if (togglePauseResume()) e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function preloadUrl(url: string | null | undefined) {
    if (!url || typeof Audio === "undefined") return;
    if (preloadRef.current?.src === url) return;
    const a = new Audio();
    a.preload = "auto";
    a.src = url;
    preloadRef.current = a;
  }

  // Single shared element; only touch src when it actually changes.
  // Same URL again (repeat / replay) restarts from 0 without re-buffering.
  function playUrl(url: string) {
    const audio = audioRef.current;
    if (!audio || !url) return;
    if (audio.src !== url) audio.src = url;
    else audio.currentTime = 0;
    audio.playbackRate = stateRef.current.speed;
    audio.play().catch(() => setIsPlaying(false));
  }

  // Instant pause/resume: same element, never touch src/currentTime.
  // Returns false when there is nothing mid-playback to resume.
  function togglePauseResume(): boolean {
    const audio = audioRef.current;
    if (!audio || !audio.src) return false;
    if (!audio.paused) {
      audio.pause();
      return true;
    }
    if (audio.currentTime > 0 && !audio.ended) {
      audio.playbackRate = stateRef.current.speed;
      audio.play().catch(() => {});
      return true;
    }
    return false;
  }

  function playVerse(v: Verse) {
    if (!v.audioUrl) return;
    modeRef.current = "ayah";
    setCurrentKey(v.verse_key);
    setActiveWordPos(null);
    playUrl(v.audioUrl);
    const list = stateRef.current.verses;
    const idx = list.findIndex((x) => x.verse_key === v.verse_key);
    preloadUrl(list[idx + 1]?.audioUrl);
    if (stateRef.current.autoplay) {
      document
        .getElementById(`ayah-${v.verse_key}`)
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function toggleVerse(v: Verse) {
    if (currentKey === v.verse_key && modeRef.current === "ayah" && togglePauseResume()) return;
    repeatsLeftRef.current = stateRef.current.repeat;
    playVerse(v);
  }

  function handleEnded() {
    setIsPlaying(false);
    if (modeRef.current === "word") {
      setActiveWordPos(null);
      return;
    }
    const { verses: list, currentKey: key, autoplay: auto } = stateRef.current;
    const current = list.find((x) => x.verse_key === key);
    repeatsLeftRef.current -= 1;
    if (repeatsLeftRef.current > 0 && current?.audioUrl) {
      playUrl(current.audioUrl); // same src, no re-buffer
      return;
    }
    if (auto && current) {
      const next = list[list.indexOf(current) + 1];
      if (next) {
        repeatsLeftRef.current = stateRef.current.repeat;
        playVerse(next);
        return;
      }
      setAutoplay(false);
    }
    setActiveWordPos(null);
  }

  function stop() {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    repeatsLeftRef.current = 0;
    setIsPlaying(false);
    setCurrentKey(null);
    setActiveWordPos(null);
  }

  function playWord(key: string, w: Word) {
    const url = wordAudioUrl(w);
    if (!url) return;
    modeRef.current = "word";
    repeatsLeftRef.current = 1;
    setCurrentKey(key);
    setActiveWordPos(w.position);
    playUrl(url);
  }

  function toggleBookmark(key: string) {
    const p = loadProgress();
    p.bookmarks = p.bookmarks.includes(key)
      ? p.bookmarks.filter((b) => b !== key)
      : [...p.bookmarks, key];
    saveProgress(p);
    setBookmarks(p.bookmarks);
  }

  return (
    <div className="page-enter">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
        তিলাওয়াত: {RECITER_NAME}
        {translator ? <> • অনুবাদ: {translator}</> : null}
      </p>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
        প্রতিটি শব্দের নিচে বাংলা উচ্চারণ ও অর্থ দেওয়া আছে। উচ্চারণ শুধু সহায়ক
        (needs review) — সঠিক উচ্চারণ ক্বারীর অডিও শুনে শিখুন।
      </p>

      {/* One shared audio element for ayah + word playback. */}
      <audio
        ref={audioRef}
        preload="auto"
        className="hidden"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
      />

      <div className="mt-4">
        <DisplayToggles prefs={prefs}>
          <div className="flex w-full flex-wrap items-center gap-2">
            <button
              className="btn"
              disabled={!verses.length}
              onClick={() => {
                if (currentKey && togglePauseResume()) return;
                // Ended mid-surah: replay that ayah; otherwise start over.
                const target =
                  verses.find((x) => x.verse_key === currentKey) ?? verses[0];
                if (target) {
                  repeatsLeftRef.current = repeat;
                  playVerse(target);
                }
              }}
            >
              {isPlaying ? "⏸ বিরতি দিন" : currentKey ? "▶ আবার চালান" : "▶ শুরু থেকে শুনুন"}
            </button>
            <button className="btn-ghost" onClick={stop}>⏹ থামুন</button>
            <label className="flex items-center gap-1">
              পুনরাবৃত্তি{" "}
              <select
                className="rounded-full border border-stone-300 bg-transparent px-2 py-1 dark:border-stone-600"
                value={repeat}
                onChange={(e) => setRepeat(Number(e.target.value))}
              >
                {[1, 3, 5, 10].map((n) => (
                  <option key={n} value={n}>{n} বার</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1">
              গতি{" "}
              <select
                className="rounded-full border border-stone-300 bg-transparent px-2 py-1 dark:border-stone-600"
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                <option value={0.5}>ধীর (০.৫×)</option>
                <option value={0.75}>০.৭৫×</option>
                <option value={1}>স্বাভাবিক (১×)</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={autoplay}
                onChange={(e) => setAutoplay(e.target.checked)}
              />{" "}
              অটো-প্লে
            </label>
            <label className="flex cursor-pointer items-center gap-1">
              <input
                type="checkbox"
                checked={showTajweed}
                onChange={(e) => setShowTajweed(e.target.checked)}
              />{" "}
              তাজভীদ রঙ
            </label>
          </div>
        </DisplayToggles>
      </div>
      <p className="text-xs text-stone-500 dark:text-stone-400">
        টিপস: যেকোনো আরবি শব্দে ট্যাপ করলে সেই শব্দের উচ্চারণ শুনতে পারবেন।
        স্পেস চাপলে চলমান তিলাওয়াত থামবে/আবার চলবে।
      </p>

      {loading && (
        <div className="skeleton-list mt-4" aria-label="লোড হচ্ছে" aria-busy="true">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      )}
      {error && <p className="card mt-4 text-center text-red-600 dark:text-red-400">{error}</p>}

      <div className="stagger mt-4 space-y-4">
        {verses.map((v) => {
          const isActive = currentKey === v.verse_key;
          const ayahPlaying = isActive && isPlaying && modeRef.current === "ayah";
          return (
            <article
              key={v.verse_key}
              id={`ayah-${v.verse_key}`}
              className={`card reader-card ${isActive ? "is-active" : ""}`}
            >
              <div className="flex items-center gap-2 text-sm text-stone-500 dark:text-stone-400">
                <span className="rounded-full bg-brand-light px-2 py-0.5 font-semibold text-brand-dark dark:bg-brand-dark dark:text-brand-light">
                  {v.verse_key}
                </span>
                <span className="flex-1" />
                <button className="btn-ghost" onClick={() => toggleVerse(v)}>
                  {ayahPlaying
                    ? "⏸ বিরতি দিন"
                    : isActive && modeRef.current === "ayah"
                      ? "▶ আবার চালান"
                      : "▶ আয়াত শুনুন"}
                </button>
                <button
                  className="btn-ghost"
                  aria-label="বুকমার্ক"
                  aria-pressed={bookmarks.includes(v.verse_key)}
                  onClick={() => toggleBookmark(v.verse_key)}
                >
                  {bookmarks.includes(v.verse_key) ? "🔖" : "🏷️"}
                </button>
              </div>

              {showTajweed && v.tajweed ? (
                <p className="arabic mt-2 text-right text-3xl" dir="rtl">
                  {parseTajweed(v.tajweed).map((s, i) => (
                    <span key={i} style={s.color ? { color: s.color } : undefined}>
                      {s.text}
                    </span>
                  ))}
                </p>
              ) : v.words.length ? (
                <div className="mt-2 flex flex-wrap gap-x-2 gap-y-2" dir="rtl">
                  {v.words.map((w) =>
                    w.char_type_name === "word" ? (
                      <span key={w.id} className="flex flex-col items-center">
                        <button
                          type="button"
                          title="শব্দটি শুনুন"
                          className={`word-btn arabic rounded-lg px-1 text-3xl ${
                            isActive && activeWordPos === w.position ? "is-active-word" : ""
                          }`}
                          onClick={() => playWord(v.verse_key, w)}
                        >
                          {w.text_indopak}
                        </button>
                        {prefs.showPronunciation && w.banglaPronunciation && (
                          <span className="text-sm font-medium" dir="auto">
                            {w.banglaPronunciation}
                          </span>
                        )}
                        {prefs.showMeaning && w.meaningBn && (
                          <span
                            className="max-w-[90px] text-center text-[11px] text-stone-500 dark:text-stone-400"
                            dir="auto"
                          >
                            {w.meaningBn}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span key={w.id} className="arabic px-1 text-3xl" aria-hidden="true">
                        {w.text_indopak}
                      </span>
                    )
                  )}
                </div>
              ) : (
                <p className="arabic mt-2 text-right text-3xl" dir="rtl">
                  {v.text_indopak}
                </p>
              )}

              {prefs.showPronunciation && v.banglaPronunciation && (
                <p className="mt-3 text-base leading-relaxed" dir="auto">
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    উচ্চারণ (সহায়ক, needs review):{" "}
                  </span>
                  {v.banglaPronunciation}
                </p>
              )}
              {prefs.showMeaning && v.translation && (
                <p className="mt-1 leading-relaxed" dir="auto">
                  <span className="text-xs text-stone-500 dark:text-stone-400">অর্থ: </span>
                  {v.translation}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
