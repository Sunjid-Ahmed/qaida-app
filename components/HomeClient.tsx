"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { QAIDA_LESSONS } from "@/data/qaida";
import { currentStreak, lessonUnlocked, loadProgress, type Progress } from "@/lib/store";

export default function HomeClient() {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => setP(loadProgress()), []);
  const ids = QAIDA_LESSONS.map((l) => l.id);
  const done = p?.completedLessons.length ?? 0;

  return (
    <div className="page-enter">
      <section className="islamic-hero">
        <h1 className="text-3xl font-bold">আসসালামু আলাইকুম 🌙</h1>
        <p className="mx-auto mt-2 max-w-xl leading-relaxed">
          ধাপে ধাপে কুরআন পড়া শিখুন — প্রথমে কায়দা, তারপর আম্মা পারা, শেষে পূর্ণ কুরআন।
          কোনো অ্যাকাউন্ট ছাড়াই (গেস্ট মোডে) সব চলবে; অগ্রগতি এই ডিভাইসেই সেভ থাকে।
        </p>
      </section>
      {p && (
        <div className="card mt-4 flex flex-wrap gap-4 text-sm">
          <span>🔥 ধারাবাহিকতা: <b>{currentStreak(p)} দিন</b></span>
          <span>✅ কায়দা পাঠ শেষ: <b>{done}/{QAIDA_LESSONS.length}</b></span>
          <span>🔖 বুকমার্ক: <b>{p.bookmarks.length}</b></span>
          {p.lastRead && (
            <Link className="font-semibold text-brand" href={p.lastRead}>
              ↩ শেষ পড়া থেকে চালিয়ে যান
            </Link>
          )}
        </div>
      )}

      <div className="stagger mt-6 space-y-4">
        <section className="card card-hover">
          <h2 className="text-xl font-bold">ধাপ ১: কায়দা</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            হরফ, আকৃতি, মাখরাজ, হরকত, তানভীন, সুকূন, মদ্দ, তাশদীদ ও প্রাথমিক তাজভীদ।
          </p>
          <div className="stagger mt-3 grid gap-2 sm:grid-cols-2">
            {QAIDA_LESSONS.map((l, i) => {
              const unlocked = !p || lessonUnlocked(p, ids, i);
              return unlocked ? (
                <Link key={l.id} href={`/qaida/${l.id}`} className="btn-ghost justify-between">
                  {l.titleBn} {p?.completedLessons.includes(l.id) ? "✅" : ""}
                </Link>
              ) : (
                <span key={l.id} className="btn-ghost justify-between opacity-50">
                  🔒 {l.titleBn}
                </span>
              );
            })}
          </div>
        </section>

        <section className="card card-hover">
          <h2 className="text-xl font-bold">ধাপ ২: আম্মা পারা</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            সূরা আল-ফাতিহা ও ৩০ নম্বর পারার ছোট সূরাগুলো — শুনে শুনে পড়ুন।
          </p>
          <Link href="/amma" className="btn mt-3">আম্মা পারা শুরু করুন →</Link>
        </section>

        <section className="card card-hover">
          <h2 className="text-xl font-bold">ধাপ ৩: পূর্ণ কুরআন</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            ১১৪ সূরা অথবা ৩০ পারা অনুযায়ী — বাংলা অনুবাদ ও তিলাওয়াতসহ।
          </p>
          <Link href="/quran" className="btn mt-3">কুরআন পড়ুন →</Link>
        </section>
      </div>
    </div>
  );
}
