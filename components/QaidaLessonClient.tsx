"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { QaidaLesson } from "@/data/qaida";
import { loadProgress, saveProgress, touchStreak } from "@/lib/store";

// One lesson: lines with upload-audio slot (teacher recording) + own voice
// recording to compare. No TTS anywhere. Quiz at the end; >=60% unlocks next.
export default function QaidaLessonClient({ lesson, nextId }: { lesson: QaidaLesson; nextId: string | null }) {
  const [uploads, setUploads] = useState<Record<number, string>>({});
  const [recordings, setRecordings] = useState<Record<number, string>>({});
  const [recordingAt, setRecordingAt] = useState<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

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
    <div>
      <h1 className="text-2xl font-bold">{lesson.titleBn}</h1>
      <p className="mt-2 leading-relaxed">{lesson.introBn}</p>
      <p className="mt-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 p-2 text-sm">
        ⚠️ এই পাঠটি যাচাই-সাপেক্ষ (needs review)। সঠিক উচ্চারণ শিক্ষকের মুখে শুনে শিখুন — এখানে কোনো কৃত্রিম কণ্ঠ (TTS) ব্যবহার করা হয়নি।
      </p>

      <div className="mt-4 space-y-3">
        {lesson.items.map((item, i) => (
          <div key={i} className="card">
            <div className="flex flex-wrap items-center gap-3">
              <span className="arabic text-4xl" dir="rtl">{item.ar}</span>
              <span className="flex-1">
                <span className="font-semibold">{item.bn}</span>
                {item.note && <span className="block text-sm text-stone-500">{item.note}</span>}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <label className="btn-ghost cursor-pointer">
                🎧 শিক্ষকের অডিও আপলোড
                <input
                  type="file" accept="audio/*" className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setUploads((u) => ({ ...u, [i]: URL.createObjectURL(f) }));
                  }}
                />
              </label>
              {uploads[i] && <audio controls src={uploads[i]} className="h-9" />}
              <button className="btn-ghost" onClick={() => toggleRecord(i)}>
                {recordingAt === i ? "⏹ রেকর্ড থামান" : "🎙️ নিজে রেকর্ড করুন"}
              </button>
              {recordings[i] && <audio controls src={recordings[i]} className="h-9" />}
            </div>
            {(uploads[i] || recordings[i]) && (
              <p className="mt-1 text-xs text-stone-500">শিক্ষকের অডিও ও নিজের রেকর্ডিং পাশাপাশি শুনে মিলিয়ে দেখুন।</p>
            )}
          </div>
        ))}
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
    <section className="card mt-8">
      <h2 className="text-xl font-bold">✏️ ছোট কুইজ</h2>
      <p className="text-sm text-stone-500">সঠিক নামটি বেছে নিন। ৬০% বা বেশি পেলে পরের পাঠ খুলবে।</p>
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
