# Qaida App — Quran Reading for Bangla Beginners

Bangla-interface website to learn Quran reading step by step: **Qaida → Amma Para (Juz 30) → Full Quran**.

**Live:** not yet deployed. This is the Next.js 15 (TypeScript, App Router) version,
repo **Sunjid-Ahmed/qaida-app**. (An earlier phase3 build is live at
https://qaida-app-phase3.vercel.app — that is a different deployment.)

Bangla guide: [README_BN.md](README_BN.md)

## Features
- Qaida lessons (letters, shapes, makhraj, harakat, tanween, sukoon, madd, tashdeed, basic tajweed, practice words) with quizzes and lesson unlocking (60% to pass)
- Amma Para (Al-Fatiha + Juz 30) and full Quran reader
- Full Quran browsing three ways: **by surah** (all 114, live search by name/number/Bangla/Arabic, Makki/Madani filter), **by topic** (8 curated collections — namaz & dua, patience, prophets' stories, akhirah, family & society, creation, iman & tawhid, short surahs for memorisation), and **by para/juz** (30, with the surahs and ayah ranges in each)
- IndoPak Arabic text, Bangla translation, per-ayah audio (repeat / slow / auto-play), word tap-to-hear, tajweed colour coding
- Progress, streak, bookmarks and last-read — guest mode in localStorage, no account needed
- Optional Supabase email magic-link sign-in (`/account`) with progress + bookmark sync across devices
- Dark mode, mobile-friendly

## Data sources (accuracy rules)
Quran text, translation and audio are loaded live from verified APIs — **nothing Quranic is hardcoded or AI-generated/edited**, and attribution is shown in the app footer:

- **Quran.com API** (`api.quran.com/api/v4`): IndoPak Arabic text, word-by-word audio, per-ayah recitation (Mishari Rashid al-Afasy, reciter id 7 — verified against `resources/chapter_reciters`), surah/para metadata.
- **AlQuran.cloud**: Bangla translation by **Muhiuddin Khan** (`bn.bengali` edition, verified — Quran.com does not carry it) and tajweed colour markup (`quran-tajweed`). If AlQuran.cloud is unreachable, the translation falls back to Quran.com's Taisirul Quran (id 161) and the translator name shown changes to match.
- Topic collections store only surah numbers + Bangla descriptions; surah names/ayah counts are resolved from the live API.
- Qaida content is marked **"needs review"** until checked by a qualified qari. No TTS anywhere — real reciter audio only; Qaida lines have a teacher-audio upload slot and a record-and-compare option.

## Run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000

Production check: `npm run build` then `npm start`.

## Environment (optional Supabase)
The app runs fully without Supabase (guest mode, progress in the browser).
For magic-link sign-in + cross-device sync:

1. Create a free project at https://supabase.com.
2. Run [`supabase/schema.sql`](supabase/schema.sql) once in the SQL editor (creates `user_progress` + `bookmarks` with row-level security).
3. Copy `.env.example` to `.env.local` and fill in Project Settings → API values:
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   ```
   Only the **anon** key — never the `service_role` key.
4. In Supabase Authentication → URL Configuration, set the Site URL to your
   deployed domain and add `https://your-domain/**` plus
   `http://localhost:3000/**` as Redirect URLs.

Sync mapping (localStorage `Progress` ↔ schema) is documented at the top of
[`lib/sync.ts`](lib/sync.ts); sign-in state lives in
[`components/AuthProvider.tsx`](components/AuthProvider.tsx).

## Deploy
GitHub → Vercel (Next.js preset, no extra settings). Add the two Supabase env
vars in Vercel (Project → Settings → Environment Variables) if you use sync,
redeploy, then set the Supabase Auth Site/Redirect URLs to the live domain as
above. Every push to GitHub redeploys automatically.
