import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "কায়দা থেকে কুরআন — বাংলা শিক্ষার্থীদের জন্য",
  description: "কায়দা, আম্মা পারা ও পূর্ণ কুরআন পড়া শেখার সহজ অ্যাপ",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body>
        <header className="sticky top-0 z-10 border-b border-stone-200 dark:border-stone-800 bg-stone-50/90 dark:bg-stone-950/90 backdrop-blur">
          <nav className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 text-sm sm:text-base">
            <Link href="/" className="font-bold text-brand">📖 কায়দা থেকে কুরআন</Link>
            <span className="flex-1" />
            <Link href="/qaida" className="hover:text-brand">কায়দা</Link>
            <Link href="/amma" className="hover:text-brand">আম্মা পারা</Link>
            <Link href="/quran" className="hover:text-brand">পূর্ণ কুরআন</Link>
            <ThemeToggle />
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-10 pt-4 text-center text-xs text-stone-500">
          <p>
            কুরআনের আরবি পাঠ (ইন্দোপাক), শব্দভিত্তিক অডিও ও তিলাওয়াত:{" "}
            <a className="underline" href="https://api.quran.com" target="_blank" rel="noreferrer">Quran.com API</a>
            {" "}• বাংলা অনুবাদ (মুহিউদ্দীন খান) ও তাজভীদ রঙ:{" "}
            <a className="underline" href="https://alquran.cloud" target="_blank" rel="noreferrer">AlQuran.cloud</a>
          </p>
          <p className="mt-1">কায়দা পাঠগুলো যাচাই-সাপেক্ষ (needs review) — যোগ্য শিক্ষকের কাছে শিখে নিন।</p>
        </footer>
      </body>
    </html>
  );
}
