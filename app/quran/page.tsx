"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchChapters, QURAN_API, type Chapter } from "@/lib/quran";
import { TOPIC_COLLECTIONS } from "@/data/topicCollections";

// Full Quran browsing: সূরা / বিষয় / পারা অনুসারে (ported from phase3).
// Surah metadata comes live from the Quran.com API via lib/quran.ts
// fetchChapters (Chapter already carries revelation_place for the
// Makki/Madani filter); the 30-para structure comes from /juzs below.
// Topic collections hold only surah numbers — names are resolved from
// the live chapter list. No Quran text is hardcoded anywhere here.

type Tab = "surah" | "topic" | "para";
type Place = "all" | "makkah" | "madinah";

interface JuzSection {
  chapterNumber: number;
  startAyah: number;
  endAyah: number;
}
interface Juz {
  juzNumber: number;
  sections: JuzSection[];
}

async function fetchJuzList(): Promise<Juz[]> {
  const r = await fetch(`${QURAN_API}/juzs`);
  if (!r.ok) throw new Error(`${r.status} juzs`);
  const d = await r.json();
  return (d.juzs ?? []).map((j: { juz_number: number; verse_mapping: Record<string, string> }) => ({
    juzNumber: j.juz_number,
    sections: Object.entries(j.verse_mapping ?? {}).map(([chapterNumber, range]) => {
      const [startAyah, endAyah] = range.split("-").map(Number);
      return { chapterNumber: Number(chapterNumber), startAyah, endAyah };
    }),
  }));
}

const TABS: { id: Tab; label: string }[] = [
  { id: "surah", label: "সূরা অনুসারে" },
  { id: "topic", label: "বিষয় অনুসারে" },
  { id: "para", label: "পারা অনুসারে" },
];

function SurahCard({ c, juz }: { c: Chapter; juz?: number }) {
  return (
    <Link
      href={`/surah/${c.id}`}
      className="card flex items-center gap-3 hover:ring-2 hover:ring-brand"
    >
      <span className="shrink-0 rounded-full bg-brand-light px-2 py-0.5 text-sm font-bold text-brand-dark dark:bg-brand-dark dark:text-brand-light">
        {c.id}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {c.name_simple}{" "}
          <span className="font-normal text-stone-500">· {c.translated_name.name}</span>
        </span>
        <span className="block text-sm text-stone-500">
          {c.verses_count} আয়াত · {c.revelation_place === "makkah" ? "মাক্কী" : "মাদানী"}
          {juz ? ` · পারা ${juz}` : ""}
        </span>
      </span>
      <span className="arabic shrink-0 text-2xl" dir="rtl">
        {c.name_arabic}
      </span>
    </Link>
  );
}

export default function QuranPage() {
  const [tab, setTab] = useState<Tab>("surah");
  const [chapters, setChapters] = useState<Chapter[] | null>(null);
  const [juzs, setJuzs] = useState<Juz[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState<Place>("all");

  const load = useCallback(() => {
    setError("");
    // allSettled: a juz-list failure must not block surah/topic browsing.
    Promise.allSettled([fetchChapters(), fetchJuzList()]).then(([ch, jz]) => {
      if (ch.status === "fulfilled") setChapters(ch.value);
      else setError("ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।");
      if (jz.status === "fulfilled") setJuzs(jz.value);
    });
  }, []);

  useEffect(load, [load]);

  const byNumber = useMemo(() => {
    const map = new Map<number, Chapter>();
    (chapters ?? []).forEach((c) => map.set(c.id, c));
    return map;
  }, [chapters]);

  // Surah number -> first para (juz) it appears in.
  const juzBySurah = useMemo(() => {
    const map = new Map<number, number>();
    (juzs ?? []).forEach((j) =>
      j.sections.forEach((s) => {
        if (!map.has(s.chapterNumber)) map.set(s.chapterNumber, j.juzNumber);
      })
    );
    return map;
  }, [juzs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qNorm = q.replace(/[-'`\s]/g, "");
    return (chapters ?? []).filter((c) => {
      if (place !== "all" && c.revelation_place !== place) return false;
      if (!q) return true;
      return (
        String(c.id) === q ||
        c.name_simple.toLowerCase().includes(q) ||
        c.name_simple.toLowerCase().replace(/[-'`\s]/g, "").includes(qNorm) ||
        c.translated_name.name.includes(query.trim()) ||
        c.name_arabic.includes(query.trim())
      );
    });
  }, [chapters, query, place]);

  return (
    <div>
      <h1 className="text-2xl font-bold">পূর্ণ কুরআন</h1>
      <p className="mt-1 text-sm text-stone-500">
        সূরা, বিষয় অথবা পারা অনুসারে পড়তে পারবেন — তালিকা সরাসরি Quran.com API থেকে আনা হয়।
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "btn" : "btn-ghost"}
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="card mt-4 flex items-center gap-3">
          <p className="flex-1 text-red-600">{error}</p>
          <button className="btn-ghost" onClick={load}>
            আবার চেষ্টা করুন
          </button>
        </div>
      )}
      {!chapters && !error && <p className="py-10 text-center">লোড হচ্ছে…</p>}

      {tab === "surah" && chapters && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="সূরা খুঁজুন — নাম বা নম্বর (যেমন: Kahf, কাহফ, 18)"
              aria-label="সূরা খুঁজুন"
              className="min-w-[200px] flex-1 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm outline-none focus:border-brand dark:border-stone-700 dark:bg-stone-900"
            />
            {(
              [
                { id: "all", label: "সব" },
                { id: "makkah", label: "মাক্কী" },
                { id: "madinah", label: "মাদানী" },
              ] as { id: Place; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                className={place === p.id ? "btn" : "btn-ghost"}
                onClick={() => setPlace(p.id)}
                aria-pressed={place === p.id}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm text-stone-500">{filtered.length}টি সূরা</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {filtered.map((c) => (
              <SurahCard key={c.id} c={c} juz={juzBySurah.get(c.id)} />
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="mt-4 text-sm text-stone-500">
              কোনো সূরা পাওয়া যায়নি — অন্য নামে খুঁজে দেখুন।
            </p>
          )}
        </div>
      )}

      {tab === "topic" && chapters && (
        <div className="mt-4 grid gap-5">
          <p className="text-sm text-stone-500">
            বিষয় অনুসারে সাজানো সংগ্রহ — প্রতিটি বিষয়ে পরিচিত সূরাগুলো দেওয়া আছে,
            যেকোনোটিতে চাপ দিলেই পড়া শুরু হবে।
          </p>
          {TOPIC_COLLECTIONS.map((topic) => (
            <section key={topic.id} className="card">
              <h2 className="text-base font-bold">
                {topic.icon} {topic.titleBn}
              </h2>
              <p className="mb-3 mt-1 text-sm text-stone-500">{topic.descBn}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {topic.surahs.map((n) => {
                  const c = byNumber.get(n);
                  return c ? <SurahCard key={n} c={c} juz={juzBySurah.get(n)} /> : null;
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === "para" && (
        <div className="mt-4">
          {!juzs && !error && <p className="py-10 text-center">লোড হচ্ছে…</p>}
          {juzs ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {juzs.map((j) => (
                <Link
                  key={j.juzNumber}
                  href={`/para/${j.juzNumber}`}
                  className="card text-center font-semibold hover:ring-2 hover:ring-brand"
                >
                  পারা {j.juzNumber}
                  <span className="mt-1 block text-xs font-normal text-stone-500">
                    {j.sections
                      .map((s) => {
                        const name = byNumber.get(s.chapterNumber)?.name_simple ?? s.chapterNumber;
                        return `${name} ${s.startAyah}–${s.endAyah}`;
                      })
                      .join(" · ")}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            chapters && (
              // Juz metadata failed but chapters loaded — plain 30-para grid.
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                  <Link
                    key={n}
                    href={`/para/${n}`}
                    className="card text-center font-semibold hover:ring-2 hover:ring-brand"
                  >
                    পারা {n}
                  </Link>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
