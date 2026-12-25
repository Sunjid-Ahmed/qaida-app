"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchChapters, type Chapter } from "@/lib/quran";

// Amma Para stage: Al-Fatiha (1) + Juz 30 surahs (78-114), list from live API.
export default function AmmaPage() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    fetchChapters()
      .then((all) => setChapters(all.filter((c) => c.id === 1 || c.id >= 78)))
      .catch(() => setError("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।"));
  }, []);
  return (
    <div>
      <h1 className="text-2xl font-bold">আম্মা পারা</h1>
      <p className="mt-1 text-sm text-stone-500">সূরা আল-ফাতিহা ও ৩০ নম্বর পারা (সূরা আন-নাবা থেকে আন-নাস)।</p>
      {error && <p className="card mt-4 text-red-600">{error}</p>}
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
    </div>
  );
}
