"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { QaidaLesson } from "@/data/qaida";
import { loadProgress, saveProgress, touchStreak } from "@/lib/store";
import DisplayToggles, { useDisplayPrefs } from "@/components/DisplayToggles";

// One lesson: lines with upload-audio slot (teacher recording) + own voice
// recording to compare. No TTS anywhere. Quiz at the end; >=60% unlocks next.
//
// Ported from qaida-phase3 LinePlayer/DisplayToggles: Bangla pronunciation
// under every line with a pronunciation-only toggle (no meaning toggle —
// Qaida lines have no translation), and instant pause/resume for the
// uploaded audio on one shared element (src-guard, no re-buffer).
// Qaida content stays labelled needs-review.
export default function QaidaLessonClient({ lesson, nextId }: { lesson: QaidaLesson; nextId: string | null }) {
  const [uploads, setUploads] = useState<Record<number, string>>({});
  const [recordings, setRecordings] = useState<Record<number, string>>({});
  const [recordingAt, setRecordingAt] = useState<number | null>(null);
  const [playingLine, setPlayingLine] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prefs = useDisplayPrefs();

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  // Instant pause/resume for uploaded teacher audio: same element,
  // src/currentTime untouched when resuming the same line.
  function toggleUpload(i: number) {
    const audio = audioRef.current;
    const url = uploads[i];
    if (!audio || !url) return;
    if (playingLine === i && audio.src === url) {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      if (audio.currentTime > 0 && !audio.ended) {
        audio.play().catch(() => {});
        return;
      }
      audio.currentTime = 0; // ended: replay same file, no re-buffer
      audio.play().catch(() => {});
      return;
    }
    if (audio.src !== url) audio.src = url;
    else audio.currentTime = 0;
    setPlayingLine(i);
    audio.play().catch(() => setIsPlaying(false));
  }

  function handleUpload(i: number, file: File | undefined) {
    if (!file) return;
    // Replacing the file on the line that is loaded: stop the old one.
    if (playingLine === i) {
      audioRef.current?.pause();
      setPlayingLine(null);
      setIsPlaying(false);
    }
    setUploads((u) => ({ ...u, [i]: URL.createObjectURL(file) }));
  }

  async function toggleRecord(i: number) {
    if (recordingAt === i) {
      recorderRef.current?.stop();
      setRecordingAt(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunksRef.current, { type: "audio/webm" }));
        setRecordings((r) => ({ ...r, [i]: url }));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = rec;
      rec.start();
      setRecordingAt(i);
    } catch {
      alert("মাইক্রোফোনের অনুমতি পাওয়া যায়নি। ব্রাউজারে মাইক চালু করুন।");
    }
  }

  return (
    <div className="page-enter">
      <h1 className="text-2xl font-bold">{lesson.titleBn}</h1>
      <p className="mt-2 leading-relaxed">{lesson.introBn}</p>
      <p className="mt-2 rounded-lg bg-amber-100 p-2 text-sm dark:bg-amber-900/40">
        ⚠️ এই পাঠটি যাচাই-সাপেক্ষ (needs review)। সঠিক উচ্চারণ শিক্ষকের মুখে শুনে শিখুন — এখানে কোনো কৃত্রিম কণ্ঠ (TTS) ব্যবহার করা হয়নি।
      </p>

      {/* Shared element for uploaded teacher audio (pause/resume in place). */}
      <audio
        ref={audioRef}
        preload="auto"
        className="hidden"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="mt-4">
        {/* Qaida: pronunciation toggle ONLY — no meaning toggle. */}
        <DisplayToggles prefs={prefs} showMeaningToggle={false} />
      </div>

      <div className="stagger space-y-3">
        {lesson.items.map((item, i) => {
          const isActive = playingLine === i;
          const linePlaying = isActive && isPlaying;
          return (
            <div key={i} className={`card reader-card ${isActive ? "is-active" : ""}`}>
              <div className="flex flex-col items-center gap-1 text-center">
                <span className="arabic text-4xl" dir="rtl">{item.ar}</span>
                {prefs.showPronunciation && (
                  <span className="font-semibold" dir="auto">
                    <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                      উচ্চারণ (সহায়ক, needs review):{" "}
                    </span>
                    {item.bn}
                  </span>
                )}
                {item.note && (
                  <span className="max-w-[420px] text-sm text-stone-500 dark:text-stone-400">
                    {item.note}
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
                {uploads[i] ? (
                  <>
                    <button className="btn" onClick={() => toggleUpload(i)}>
                      {linePlaying ? "⏸ বিরতি দিন" : isActive ? "▶ আবার চালান" : "▶ শিক্ষকের অডিও শুনুন"}
                    </button>
                    <label className="btn-ghost cursor-pointer">
                      🎧 অডিও বদলান
                      <input
                        type="file" accept="audio/*" className="hidden"
                        onChange={(e) => handleUpload(i, e.target.files?.[0])}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-stone-500 dark:text-stone-400">
                      অডিও এখনো আপলোড করা হয়নি (needs review)
                    </span>
                    <label className="btn-ghost cursor-pointer border-dashed">
                      🎧 শিক্ষকের অডিও আপলোড
                      <input
                        type="file" accept="audio/*" className="hidden"
                        onChange={(e) => handleUpload(i, e.target.files?.[0])}
                      />
                    </label>
                  </>
                )}
                <button
                  className={`btn-ghost ${recordingAt === i ? "bg-red-500 text-white" : ""}`}
                  onClick={() => toggleRecord(i)}
                >
                  {recordingAt === i ? "⏹ রেকর্ড থামান" : "🎙️ নিজে রেকর্ড করুন"}
                </button>
                {recordings[i] && <audio controls src={recordings[i]} className="h-9" />}
              </div>
              {(uploads[i] || recordings[i]) && (
                <p className="mt-1 text-center text-xs text-stone-500 dark:text-stone-400">
                  শিক্ষকের অডিও ও নিজের রেকর্ডিং পাশাপাশি শুনে মিলিয়ে দেখুন।
                </p>
              )}
            </div>
          );
        })}
      </div>

      <Quiz lesson={lesson} nextId={nextId} />
    </div>
  );
}

function Quiz({ lesson, nextId }: { lesson: QaidaLesson; nextId: string | null }) {
  const questions = useMemo(() => {
    const items = lesson.items;
    const picked = items.filter((_, i) => i % Math.ceil(items.length / 5) === 0).slice(0, 5);
    return picked.map((item, qi) => {
      const others = items.filter((x) => x.bn !== item.bn);
      const distractors = [others[qi % others.length], others[(qi + 3) % others.length], others[(qi + 7) % others.length]]
        .filter(Boolean)
        .map((x) => x.bn);
      const options = [...new Set([item.bn, ...distractors])].sort(
        (a, b) => ((a.charCodeAt(0) + qi * 7) % 5) - ((b.charCodeAt(0) + qi * 7) % 5)
      );
      return { ar: item.ar, answer: item.bn, options };
    });
  }, [lesson]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [score, setScore] = useState<number | null>(null);

  function submit() {
    const correct = questions.filter((q, i) => answers[i] === q.answer).length;
    const pct = Math.round((correct / questions.length) * 100);
    setScore(pct);
    const p = touchStreak(loadProgress());
    p.quizScores[lesson.id] = Math.max(p.quizScores[lesson.id] ?? 0, pct);
    if (pct >= 60 && !p.completedLessons.includes(lesson.id)) p.completedLessons.push(lesson.id);
    saveProgress(p);
  }

  return (
    <section className="card reader-card mt-8">
      <h2 className="text-xl font-bold">✏️ ছোট কুইজ</h2>
      <p className="text-sm text-stone-500 dark:text-stone-400">সঠিক নামটি বেছে নিন। ৬০% বা বেশি পেলে পরের পাঠ খুলবে।</p>
      {questions.map((q, i) => (
        <div key={i} className="mt-4">
          <p className="arabic text-3xl" dir="rtl">{q.ar}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {q.options.map((o) => (
              <button
                key={o}
                onClick={() => setAnswers((a) => ({ ...a, [i]: o }))}
                className={`btn-ghost ${answers[i] === o ? "ring-2 ring-brand" : ""} ${
                  score !== null && o === q.answer ? "bg-green-100 dark:bg-green-900" : ""
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button className="btn mt-5" disabled={Object.keys(answers).length < questions.length} onClick={submit}>
        উত্তর জমা দিন
      </button>
      {score !== null && (
        <p className="mt-3 font-semibold">
          আপনার স্কোর: {score}%{" "}
          {score >= 60 ? "🎉 পরের পাঠ খুলে গেছে!" : "আরেকবার অনুশীলন করে আবার চেষ্টা করুন।"}
        </p>
      )}
      {score !== null && score >= 60 && nextId && (
        <Link className="btn mt-3" href={`/qaida/${nextId}`}>পরের পাঠ →</Link>
      )}
      {score !== null && score >= 60 && !nextId && (
        <Link className="btn mt-3" href="/amma">এবার আম্মা পারা শুরু করুন →</Link>
      )}
    </section>
  );
}
