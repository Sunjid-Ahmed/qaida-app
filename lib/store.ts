// Guest-mode progress in localStorage. No account needed.
// If Supabase env vars are set later, sync can be layered on top (see README_BN.md).
export interface Progress {
  completedLessons: string[];
  quizScores: Record<string, number>;
  bookmarks: string[]; // verse_keys like "78:1"
  lastRead: string | null; // e.g. "/surah/78"
  streakDays: string[]; // ISO dates yyyy-mm-dd
}
const KEY = "qaida-progress-v1";
const empty: Progress = { completedLessons: [], quizScores: {}, bookmarks: [], lastRead: null, streakDays: [] };

export function loadProgress(): Progress {
  if (typeof window === "undefined") return empty;
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return empty;
  }
}
export function saveProgress(p: Progress) {
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(p));
}
export function touchStreak(p: Progress): Progress {
  const today = new Date().toISOString().slice(0, 10);
  if (!p.streakDays.includes(today)) p = { ...p, streakDays: [...p.streakDays, today] };
  return p;
}
export function currentStreak(p: Progress): number {
  const days = new Set(p.streakDays);
  let streak = 0;
  const d = new Date();
  // today may not be done yet — start from today, else yesterday
  if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (days.has(d.toISOString().slice(0, 10))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
export function lessonUnlocked(p: Progress, lessonIds: string[], index: number): boolean {
  if (index === 0) return true;
  const prev = lessonIds[index - 1];
  return (p.quizScores[prev] ?? 0) >= 60 || p.completedLessons.includes(prev);
}
