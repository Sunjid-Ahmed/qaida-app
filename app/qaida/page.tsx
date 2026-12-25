"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { QAIDA_LESSONS } from "@/data/qaida";
import { lessonUnlocked, loadProgress, type Progress } from "@/lib/store";

// Qaida index: lesson cards with lock/completion state from guest progress.
// (Previously this route reused the whole home page; now it is a focused
// stage-1 index. Lesson content stays needs-review — see lesson pages.)
export default function QaidaIndex() {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => setP(loadProgress()), []);
  const ids = QAIDA_LESSONS.map((l) => l.id);
  const done = p?.completedLessons.length ?? 0;

  return (
    <div className="page-enter">
      <section className="islamic-hero">
        <h1 className="text-2xl font-bold">ধাপ ১: কায়দা</h1>
        <p className="mx-auto mt-1 max-w-xl text-sm text-stone-500 dark:text-stone-400">
          হরফ, আকৃতি, মাখরাজ, হরকত, তানভীন, সুকূন, মদ্দ, তাশদীদ ও প্রাথমিক তাজভীদ।
          প্রতিটি পাঠের কুইজে ৬০% পেলে পরের পাঠ খুলবে।
        </p>
        {p && (
          <p className="mt-2 text-sm font-semibold">
            ✅ শেষ হয়েছে: {done}/{QAIDA_LESSONS.length} পাঠ
          </p>
        )}
      </section>
      <p className="mt-3 rounded-lg bg-amber-100 p-2 text-sm dark:bg-amber-900/40">
        ⚠️ কায়দা পাঠগুলো যাচাই-সাপেক্ষ (needs review) — সঠিক উচ্চারণ যোগ্য শিক্ষকের কাছে শিখে নিন।
      </p>

      <div className="stagger mt-4 grid gap-3 sm:grid-cols-2">
        {QAIDA_LESSONS.map((l, i) => {
          const unlocked = !p || lessonUnlocked(p, ids, i);
          const completed = p?.completedLessons.includes(l.id);
          const score = p?.quizScores[l.id];
          const inner = (
            <>
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold">{l.titleBn}</span>
                <span aria-hidden="true">{completed ? "✅" : unlocked ? "▶" : "🔒"}</span>
              </span>
              <span className="mt-1 block text-sm font-normal text-stone-500 dark:text-stone-400">
                {l.items.length}টি লাইন
                {score !== undefined ? ` • কুইজ স্কোর: ${score}%` : ""}
                {!unlocked ? " • আগের পাঠ শেষ করুন" : ""}
              </span>
            </>
          );
          return unlocked ? (
            <Link key={l.id} href={`/qaida/${l.id}`} className="card card-hover block">
              {inner}
            </Link>
          ) : (
            <span key={l.id} className="card block opacity-50" aria-disabled="true">
              {inner}
            </span>
          );
        })}
      </div>

      <div className="mt-6 text-center">
        <Link href="/amma" className="btn">কায়দা শেষ হলে আম্মা পারা শুরু করুন →</Link>
      </div>
    </div>
  );
}
