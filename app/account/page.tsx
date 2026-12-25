"use client";
// Account page: email magic-link sign-in + progress sync status.
// Works in all three states:
//  1. Supabase env vars missing -> guest-mode explanation (localStorage).
//  2. Configured, signed out    -> magic-link form.
//  3. Signed in                 -> email, "sync now", sign out.
// If app/layout.tsx does not mount <AuthProvider> yet, this page mounts
// its own so it works standalone either way.
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import { currentStreak, loadProgress, type Progress } from "@/lib/store";

function ProgressSummary({ p }: { p: Progress | null }) {
  if (!p) return null;
  return (
    <div className="card mt-4 text-sm">
      <p className="font-semibold">আপনার অগ্রগতি (এই ডিভাইসে)</p>
      <ul className="mt-2 grid gap-1 text-stone-600 dark:text-stone-300">
        <li>✅ সম্পন্ন কায়দা পাঠ: {p.completedLessons.length}টি</li>
        <li>🔖 বুকমার্ক: {p.bookmarks.length}টি</li>
        <li>🔥 স্ট্রিক: {currentStreak(p)} দিন</li>
        {p.lastRead && (
          <li>
            ↩ শেষ পড়া:{" "}
            <Link className="font-semibold text-brand" href={p.lastRead}>
              চালিয়ে যান
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}

function AccountInner() {
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [syncMessage, setSyncMessage] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => setProgress(loadProgress()), []);
  // Refresh the summary after an automatic/manual sync merges remote data.
  useEffect(() => {
    if (auth?.lastSync?.ok) setProgress(loadProgress());
  }, [auth?.lastSync]);

  if (!auth) return null; // provider mounted by the wrapper below

  if (!auth.configured) {
    return (
      <div>
        <h1 className="text-2xl font-bold">অ্যাকাউন্ট</h1>
        <div className="card mt-4 text-sm leading-relaxed">
          <p>
            এখনো Supabase কনফিগার করা হয়নি, তাই অ্যাকাউন্ট ছাড়াই{" "}
            <b>গেস্ট মোডে</b> সব চলছে — আপনার অগ্রগতি, বুকমার্ক ও স্ট্রিক এই
            ব্রাউজারেই (localStorage) সেভ হচ্ছে। সাইন ইন করার দরকার নেই।
          </p>
          <p className="mt-2">
            একাধিক ডিভাইসে অগ্রগতি সিঙ্ক করতে চাইলে Supabase প্রজেক্ট বানিয়ে{" "}
            <code>supabase/schema.sql</code> চালান এবং{" "}
            <code>.env.example</code> অনুযায়ী দুটি env var বসান (বিস্তারিত
            README.md-তে)।
          </p>
        </div>
        <ProgressSummary p={progress} />
      </div>
    );
  }

  if (auth.loading) return <p className="py-10 text-center">লোড হচ্ছে…</p>;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSending(true);
    const { error: err } = await auth!.signInWithOtp(email);
    setSending(false);
    if (err) setError("সাইন ইন লিংক পাঠানো যায়নি। ইমেইল ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।");
    else setSent(true);
  }

  async function handleSync() {
    setSyncMessage("");
    const result = await auth!.syncNow();
    if (result.ok) {
      setProgress(loadProgress());
      setSyncMessage("✅ সিঙ্ক হয়ে গেছে — অগ্রগতি ও বুকমার্ক সব ডিভাইসে একই থাকবে।");
    } else if (result.skipped) {
      setSyncMessage("সিঙ্ক করতে আগে সাইন ইন করুন।");
    } else {
      setSyncMessage("সিঙ্ক করা যায়নি — ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।");
    }
  }

  if (auth.user) {
    return (
      <div>
        <h1 className="text-2xl font-bold">অ্যাকাউন্ট</h1>
        <div className="card mt-4">
          <p className="text-sm">
            সাইন ইন করা আছে: <b>{auth.user.email}</b>
          </p>
          <p className="mt-1 text-sm text-stone-500">
            সাইন ইন করার পর অগ্রগতি ও বুকমার্ক নিজে থেকেই সিঙ্ক হয়।
            {auth.syncing ? " এখন সিঙ্ক হচ্ছে…" : ""}
            {!auth.syncing && auth.lastSync?.ok ? " শেষ সিঙ্ক সফল হয়েছে।" : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn" onClick={handleSync} disabled={auth.syncing}>
              {auth.syncing ? "সিঙ্ক হচ্ছে…" : "🔄 এখনই সিঙ্ক করুন"}
            </button>
            <button className="btn-ghost" onClick={() => auth.signOut()}>
              লগ আউট
            </button>
          </div>
          {syncMessage && <p className="mt-3 text-sm">{syncMessage}</p>}
        </div>
        <ProgressSummary p={progress} />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">সাইন ইন করুন</h1>
      <p className="mt-2 text-sm text-stone-500">
        ইমেইল দিন — একটি সাইন-ইন লিংক পাঠানো হবে (পাসওয়ার্ড লাগবে না)। এতে
        আপনার অগ্রগতি, বুকমার্ক ও স্ট্রিক সব ডিভাইসে সিঙ্ক থাকবে। অ্যাকাউন্ট
        ছাড়াও গেস্ট মোডে সবকিছু ব্যবহার করা যাবে।
      </p>
      {sent ? (
        <p className="card mt-4 text-sm">
          ✅ লিংক পাঠানো হয়েছে — <b>{email}</b> ইনবক্স (ও স্প্যাম ফোল্ডার) চেক
          করে লিংকে চাপ দিন। লিংকটি একবারই ব্যবহার করা যাবে।
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 flex flex-wrap gap-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            aria-label="ইমেইল"
            className="min-w-[220px] flex-1 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm outline-none focus:border-brand dark:border-stone-700 dark:bg-stone-900"
          />
          <button type="submit" className="btn" disabled={sending}>
            {sending ? "পাঠানো হচ্ছে…" : "লিংক পাঠান"}
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <ProgressSummary p={progress} />
    </div>
  );
}

export default function AccountPage() {
  const auth = useAuth();
  if (auth) return <AccountInner />;
  return (
    <AuthProvider>
      <AccountInner />
    </AuthProvider>
  );
}
