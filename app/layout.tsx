import "./globals.css";
import Link from "next/link";
import type { Metadata } from "next";
import ThemeToggle from "@/components/ThemeToggle";
import AuthProvider from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: "কায়দা থেকে কুরআন — বাংলা শিক্ষার্থীদের জন্য",
  description: "কায়দা, আম্মা পারা ও পূর্ণ কুরআন পড়া শেখার সহজ অ্যাপ",
  // Favicon files live in public/ (green-book icon); Next emits the
  // <link rel="icon"> tags from this.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png" },
    ],
    apple: [{ url: "/favicon.png", type: "image/png" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body>
        <header className="islamic-header">
          <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm sm:text-base">
            <Link
              href="/"
              className="flex items-center gap-2 font-bold text-[#0b4f4a] dark:text-[#e9d3a3]"
            >
              <svg width="26" height="26" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
                <path
                  d="M24 3 L29 19 L45 24 L29 29 L24 45 L19 29 L3 24 L19 19 Z"
                  fill="none"
                  stroke="#C9922B"
                  strokeWidth="2.4"
                />
                <circle cx="24" cy="24" r="5" fill="#0B4F4A" />
              </svg>
              কায়দা থেকে কুরআন
            </Link>
            <span className="flex-1" />
            <Link href="/qaida" className="hover:text-brand">কায়দা</Link>
            <Link href="/amma" className="hover:text-brand">আম্মা পারা</Link>
            <Link href="/quran" className="hover:text-brand">পূর্ণ কুরআন</Link>
            <Link href="/account" className="hover:text-brand">অ্যাকাউন্ট / সাইন ইন</Link>
            <ThemeToggle />
          </nav>
        </header>
        <AuthProvider>
        <main className="page-enter mx-auto max-w-3xl px-4 py-6">{children}</main>
        </AuthProvider>
        <footer className="mx-auto max-w-3xl px-4 pb-4 pt-4 text-center text-xs text-stone-500 dark:text-stone-400">
          <p>
            কুরআনের আরবি পাঠ (ইন্দোপাক), শব্দভিত্তিক অডিও ও তিলাওয়াত:{" "}
            <a className="underline" href="https://api.quran.com" target="_blank" rel="noreferrer">Quran.com API</a>
            {" "}• বাংলা অনুবাদ (মুহিউদ্দীন খান) ও তাজভীদ রঙ:{" "}
            <a className="underline" href="https://alquran.cloud" target="_blank" rel="noreferrer">AlQuran.cloud</a>
          </p>
          <p className="mt-1">
            কায়দা পাঠ ও বাংলা উচ্চারণ-সহায়ক যাচাই-সাপেক্ষ (needs review) — যোগ্য শিক্ষক/ক্বারীর কাছে শিখে নিন।
          </p>
          <p className="islamic-footer" aria-hidden="true">✦ ✦ ✦</p>
        </footer>
      </body>
    </html>
  );
}
