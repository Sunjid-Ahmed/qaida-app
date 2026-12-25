// Progress + bookmark sync with Supabase (schema: supabase/schema.sql).
//
// Guest mode is the default: with no env vars or no signed-in user every
// function here is a graceful no-op and lib/store.ts (localStorage) stays
// the source of truth. Nothing here throws to the UI.
//
// Mapping lib/store.ts Progress <-> schema rows:
//   completedLessons -> user_progress.completed_lesson_ids
//   quizScores       -> user_progress.scores (lessonId -> percent number;
//                       phase3 rows stored {correct,total,date} objects —
//                       those are read back as a percent, see rowToProgress)
//   streakDays       -> user_progress.streak_count (current streak) +
//                       streak_last_active (latest day). The schema has no
//                       column for the full day list or for lastRead, so
//                       both ride along in scores.__meta to stay lossless.
//   (derived)        -> user_progress.unlocked_lesson_ids, from lesson order
//                       + completed/passed state (lib/store.ts lessonUnlocked)
//   (theme)          -> user_progress.dark_mode, from localStorage qaida-theme
//   weak_line_ids    -> not tracked by this app's store; an existing remote
//                       value is preserved on push instead of being wiped.
//   bookmarks        -> bookmarks table, ref_type "ayah", ref_id = verse_key
//                       (e.g. "78:1"), label derived from the key numbers.
import { getSupabase, supabaseConfigured } from "./supabase";
import {
  currentStreak,
  lessonUnlocked,
  loadProgress,
  saveProgress,
  type Progress,
} from "./store";
import { QAIDA_LESSONS } from "@/data/qaida";

export interface SyncResult {
  ok: boolean;
  /** True when sync was not attempted (guest mode / not signed in). */
  skipped?: boolean;
  reason?: "not-configured" | "not-signed-in" | "error";
  message?: string;
  /** Merged progress after a successful syncNow, already saved locally. */
  progress?: Progress;
}

interface UserProgressRow {
  user_id: string;
  unlocked_lesson_ids: string[] | null;
  completed_lesson_ids: string[] | null;
  scores: Record<string, unknown> | null;
  weak_line_ids: string[] | null;
  streak_count: number | null;
  streak_last_active: string | null;
  dark_mode: boolean | null;
}

const LESSON_IDS = QAIDA_LESSONS.map((l) => l.id);
const META_KEY = "__meta";

function unlockedLessonIds(p: Progress): string[] {
  return LESSON_IDS.filter((_, i) => lessonUnlocked(p, LESSON_IDS, i));
}

function localDarkMode(): boolean {
  if (typeof window === "undefined") return false;
  const saved = localStorage.getItem("qaida-theme");
  if (saved) return saved === "dark";
  return document.documentElement.classList.contains("dark");
}

function isIsoDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function progressToRow(
  userId: string,
  p: Progress,
  opts?: { weakLineIds?: string[]; darkMode?: boolean }
): UserProgressRow & { updated_at: string } {
  const days = [...new Set(p.streakDays.filter(isIsoDate))].sort();
  return {
    user_id: userId,
    unlocked_lesson_ids: unlockedLessonIds(p),
    completed_lesson_ids: [...new Set(p.completedLessons)],
    scores: {
      ...p.quizScores,
      [META_KEY]: { lastRead: p.lastRead, streakDays: days },
    },
    weak_line_ids: opts?.weakLineIds ?? [],
    streak_count: currentStreak(p),
    streak_last_active: days.length ? days[days.length - 1] : null,
    dark_mode: opts?.darkMode ?? localDarkMode(),
    updated_at: new Date().toISOString(),
  };
}

export function rowToProgress(
  row: Partial<UserProgressRow>,
  bookmarks: string[] = []
): Progress {
  const quizScores: Record<string, number> = {};
  let lastRead: string | null = null;
  let streakDays: string[] = [];
  for (const [key, value] of Object.entries(row.scores ?? {})) {
    if (key === META_KEY) {
      const meta = value as { lastRead?: unknown; streakDays?: unknown };
      if (typeof meta?.lastRead === "string") lastRead = meta.lastRead;
      if (Array.isArray(meta?.streakDays)) {
        streakDays = meta.streakDays.filter(isIsoDate);
      }
    } else if (typeof value === "number") {
      quizScores[key] = value;
    } else if (value && typeof value === "object") {
      // phase3 shape: { correct, total, date } -> percent
      const { correct, total } = value as { correct?: unknown; total?: unknown };
      if (typeof correct === "number" && typeof total === "number" && total > 0) {
        quizScores[key] = Math.round((correct / total) * 100);
      }
    }
  }
  // Rows written before __meta existed only have count + last active day;
  // keep at least that day so the streak does not silently reset.
  if (!streakDays.length && isIsoDate(row.streak_last_active)) {
    streakDays = [row.streak_last_active];
  }
  return {
    completedLessons: [...new Set(row.completed_lesson_ids ?? [])],
    quizScores,
    bookmarks: [...new Set(bookmarks)],
    lastRead,
    streakDays: [...new Set(streakDays)].sort(),
  };
}

/** Union merge — neither side loses progress. Local lastRead wins (this
 *  device was used most recently); scores keep the higher value. */
export function mergeProgress(local: Progress, remote: Progress): Progress {
  const quizScores = { ...remote.quizScores };
  for (const [k, v] of Object.entries(local.quizScores)) {
    quizScores[k] = Math.max(quizScores[k] ?? 0, v);
  }
  return {
    completedLessons: [...new Set([...remote.completedLessons, ...local.completedLessons])],
    quizScores,
    bookmarks: [...new Set([...remote.bookmarks, ...local.bookmarks])],
    lastRead: local.lastRead ?? remote.lastRead,
    streakDays: [...new Set([...remote.streakDays, ...local.streakDays])].sort(),
  };
}

function bookmarkLabel(verseKey: string): string {
  const [surah, ayah] = verseKey.split(":");
  return ayah ? `সূরা ${surah}, আয়াত ${ayah}` : verseKey;
}

async function resolveUserId(userId?: string | null): Promise<string | null> {
  if (userId) return userId;
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

function guestResult(): SyncResult {
  return supabaseConfigured
    ? { ok: false, skipped: true, reason: "not-signed-in" }
    : { ok: false, skipped: true, reason: "not-configured" };
}

/** Pull remote progress+bookmarks. Null in guest mode or on error. */
export async function pullProgress(userId?: string | null): Promise<Progress | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const uid = await resolveUserId(userId);
    if (!uid) return null;
    const [progressRes, bookmarksRes] = await Promise.all([
      supabase.from("user_progress").select("*").eq("user_id", uid).maybeSingle(),
      supabase.from("bookmarks").select("ref_id").eq("user_id", uid).eq("ref_type", "ayah"),
    ]);
    if (progressRes.error) throw progressRes.error;
    if (bookmarksRes.error) throw bookmarksRes.error;
    const bookmarks = (bookmarksRes.data ?? []).map((b) => b.ref_id as string);
    if (!progressRes.data && !bookmarks.length) return null;
    return rowToProgress(progressRes.data ?? {}, bookmarks);
  } catch {
    return null;
  }
}

/** Push local progress+bookmarks (bookmarks are reconciled: rows removed
 *  locally are deleted remotely). No-op result in guest mode. */
export async function pushProgress(
  progress?: Progress,
  userId?: string | null
): Promise<SyncResult> {
  const supabase = getSupabase();
  if (!supabase) return guestResult();
  try {
    const uid = await resolveUserId(userId);
    if (!uid) return guestResult();
    const p = progress ?? loadProgress();

    // Preserve weak_line_ids written by another client (phase3) — this
    // app's store does not track them.
    const { data: existing } = await supabase
      .from("user_progress")
      .select("weak_line_ids")
      .eq("user_id", uid)
      .maybeSingle();
    const { error } = await supabase
      .from("user_progress")
      .upsert(progressToRow(uid, p, { weakLineIds: existing?.weak_line_ids ?? [] }));
    if (error) throw error;

    const localKeys = [...new Set(p.bookmarks)];
    if (localKeys.length) {
      const { error: bmError } = await supabase.from("bookmarks").upsert(
        localKeys.map((ref_id) => ({
          user_id: uid,
          ref_type: "ayah",
          ref_id,
          label: bookmarkLabel(ref_id),
        })),
        { onConflict: "user_id,ref_type,ref_id" }
      );
      if (bmError) throw bmError;
    }
    const { data: remoteBookmarks, error: listError } = await supabase
      .from("bookmarks")
      .select("ref_id")
      .eq("user_id", uid)
      .eq("ref_type", "ayah");
    if (listError) throw listError;
    const stale = (remoteBookmarks ?? [])
      .map((b) => b.ref_id as string)
      .filter((refId) => !localKeys.includes(refId));
    if (stale.length) {
      const { error: delError } = await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", uid)
        .eq("ref_type", "ayah")
        .in("ref_id", stale);
      if (delError) throw delError;
    }
    return { ok: true, progress: p };
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Sync failed",
    };
  }
}

/**
 * Full sync: pull, union-merge with local, save locally, push back.
 * Safe to call on login and from a "Sync now" button; guest mode no-ops.
 * Note the merge is union-based, so a bookmark deleted on one device
 * while offline can reappear after sync — acceptable for this app.
 */
export async function syncNow(userId?: string | null): Promise<SyncResult> {
  const supabase = getSupabase();
  if (!supabase) return guestResult();
  try {
    const uid = await resolveUserId(userId);
    if (!uid) return guestResult();
    const local = loadProgress();
    const remote = await pullProgress(uid);
    const merged = remote ? mergeProgress(local, remote) : local;
    saveProgress(merged);
    const pushed = await pushProgress(merged, uid);
    return pushed.ok ? { ok: true, progress: merged } : pushed;
  } catch (err) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Sync failed",
    };
  }
}
