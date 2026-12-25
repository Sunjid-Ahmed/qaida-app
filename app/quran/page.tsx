"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchChapters, type Chapter } from "@/lib/quran";

// Full Quran: 114 surahs tab + 30 para (juz) tab. Surah list from live API.
export default function QuranPage() {
  const [tab, setTab] = useState<"surah" | "para">("surah");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    fetchChapters().then(setChapters).catch(() => setError("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।"));
  }, []);
  return (
    <div>
      <h1 className="text-2xl font-bold">পূর্ণ কুরআন</h1>
      <div className="mt-3 flex gap-2">
        <button className={tab === "surah" ? "btn" : "btn-ghost"} onClick={() => setTab("surah")}>সূরা অনুযায়ী (১১৪)</button>
        <button className={tab === "para" ? "btn" : "btn-ghost"} onClick={() => setTab("para")}>পারা অনুযায়ী (৩০)</button>
      </div>
      {error && <p className="card mt-4 text-red-600">{error}</p>}
      {tab === "surah" ? (
        <>
          {!chapters.length && !error && <p className="py-10 text-center">লোড হচ্ছে…</p>}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {chapters.map((c) => (
              <Link key={c.id} href={`/surah/${c.id}`} className="card flex items-center gap-3 hover:ring-2 hover:ring-brand">
                <span className="rounded-full bg-brand-light px-2 py-0.5 text-sm font-bold text-brand-dark dark:bg-brand-dark dark:text-brand-light">{c.id}</span>
                <span className="flex-1">
                  <span className="font-semibold">{c.name_simple}</span>
                  <span className="block text-sm text-stone-500">{c.translated_name.name} • {c.verses_count} আয়াত</span>
                </span>
                <span className="arabic text-2xl" dir="rtl">{c.name_arabic}</span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={`/para/${n}`} className="card text-center font-semibold hover:ring-2 hover:ring-brand">
              পারা {n}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
