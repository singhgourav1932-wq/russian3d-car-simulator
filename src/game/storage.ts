// localStorage persistence for the high-score table and settings.

export interface ScoreEntry {
  name: string;
  score: number;
  coins: number;
  date: string;
}

const KEY = "rt_scores_v1";
const NAME_KEY = "rt_name";
const MUTE_KEY = "rt_muted";

export function loadScores(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((x) => x && typeof x.score === "number" && typeof x.name === "string")
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function saveScores(s: ScoreEntry[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function qualifies(scores: ScoreEntry[], score: number): boolean {
  return score > 0 && (scores.length < 5 || score > scores[scores.length - 1].score);
}

export function addScore(scores: ScoreEntry[], e: ScoreEntry): ScoreEntry[] {
  const next = [...scores, e].sort((a, b) => b.score - a.score).slice(0, 5);
  saveScores(next);
  return next;
}

export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || "DRIVER";
  } catch {
    return "DRIVER";
  }
}

export function saveName(n: string) {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {
    /* ignore */
  }
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveMuted(m: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, m ? "1" : "0");
  } catch {
    /* ignore */
  }
}
