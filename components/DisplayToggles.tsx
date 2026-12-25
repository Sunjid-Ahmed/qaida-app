"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";

// Shared display preferences: Bangla pronunciation / meaning on-off.
// Ported from qaida-phase3 DisplayToggles.js.
// Persisted in localStorage, synced across reader + Qaida in the same tab
// via a custom event (and across tabs via the `storage` event).
//
// Usage:
//   const prefs = useDisplayPrefs();
//   <DisplayToggles prefs={prefs}>…extra controls…</DisplayToggles>
//   {prefs.showPronunciation && …} {prefs.showMeaning && …}
// Qaida passes showMeaningToggle={false} (pronunciation only).

const KEYS = {
  pronunciation: "qaida-show-pronunciation",
  meaning: "qaida-show-meaning",
} as const;
const EVENT = "qaida-display-prefs";

export interface DisplayPrefs {
  showPronunciation: boolean;
  showMeaning: boolean;
  setShowPronunciation: (v: boolean) => void;
  setShowMeaning: (v: boolean) => void;
}

function read(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== "0";
  } catch {
    return true;
  }
}

export function useDisplayPrefs(): DisplayPrefs {
  const [showPronunciation, setShowPronunciationState] = useState(true);
  const [showMeaning, setShowMeaningState] = useState(true);

  useEffect(() => {
    const sync = () => {
      setShowPronunciationState(read(KEYS.pronunciation));
      setShowMeaningState(read(KEYS.meaning));
    };
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const set = useCallback(
    (key: string, value: boolean, setter: (v: boolean) => void) => {
      setter(value);
      try {
        window.localStorage.setItem(key, value ? "1" : "0");
      } catch {
        /* private mode etc. — state still updates for this session */
      }
      window.dispatchEvent(new Event(EVENT));
    },
    []
  );

  const setShowPronunciation = useCallback(
    (v: boolean) => set(KEYS.pronunciation, v, setShowPronunciationState),
    [set]
  );
  const setShowMeaning = useCallback(
    (v: boolean) => set(KEYS.meaning, v, setShowMeaningState),
    [set]
  );

  return { showPronunciation, showMeaning, setShowPronunciation, setShowMeaning };
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${label} ${checked ? "দেখানো হচ্ছে" : "লুকানো আছে"}`}
      onClick={() => onChange(!checked)}
      className={`toggle-switch ${checked ? "is-on" : ""}`}
    >
      <span>
        {label}: {checked ? "সহ" : "ছাড়া"}
      </span>
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
    </button>
  );
}

// Sticky glass toolbar — stays visible under the site header while
// scrolling the reader / Qaida lesson.
export default function DisplayToggles({
  prefs: prefsProp,
  children,
  showPronunciationToggle = true,
  showMeaningToggle = true,
}: {
  prefs?: DisplayPrefs;
  children?: ReactNode;
  showPronunciationToggle?: boolean;
  showMeaningToggle?: boolean;
}) {
  const ownPrefs = useDisplayPrefs();
  const prefs = prefsProp ?? ownPrefs;
  return (
    <div className="islamic-toolbar sticky top-[64px] z-20 -mx-1 mb-4 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {showPronunciationToggle && (
          <Toggle
            label="উচ্চারণ"
            checked={prefs.showPronunciation}
            onChange={prefs.setShowPronunciation}
          />
        )}
        {showMeaningToggle && (
          <Toggle
            label="অর্থ"
            checked={prefs.showMeaning}
            onChange={prefs.setShowMeaning}
          />
        )}
        {children}
      </div>
    </div>
  );
}
