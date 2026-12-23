// ↩️ レシピ編集の取り消し・やり直し
// 編集中の画面状態のスナップショットだけを保持し、保存済み
// データや API 契約は変えない。文字入力は短時間の連続入力を
// 1 件にまとめ、1 文字ごとに履歴が埋まらないようにする。

// 📌 保持する過去の件数の上限（古いものから捨てる）。
export const editorHistoryLimit = 100;
// 📌 同じ入力欄への連続入力を 1 件にまとめる時間（ミリ秒）。
export const editorCoalesceWindowMs = 1000;

export interface EditorHistory<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  // ✏️ 直前の記録が文字入力のまとめ対象だった場合の入力欄名と時刻。
  lastCoalesceKey: string | null;
  lastRecordedAt: number | null;
}

export interface RecordEditorOptions {
  // ✏️ 同じキーで短時間に続いた記録は 1 件にまとめる。
  coalesceKey?: string;
  now?: number;
  limit?: number;
  coalesceWindowMs?: number;
}

// 📌 編集開始時点の状態から履歴を作る。
export function createEditorHistory<T>(present: T): EditorHistory<T> {
  return {
    past: [],
    present,
    future: [],
    lastCoalesceKey: null,
    lastRecordedAt: null,
  };
}

// 🎯 新しい編集状態を記録する。取り消し後に編集したら、
// やり直し先（future）は破棄して分岐を作らない。
export function recordEditorHistory<T>(
  history: EditorHistory<T>,
  next: T,
  options: RecordEditorOptions = {},
): EditorHistory<T> {
  if (next === history.present) return history;
  const now = options.now ?? Date.now();
  const windowMs = options.coalesceWindowMs ?? editorCoalesceWindowMs;
  const coalesce =
    options.coalesceKey !== undefined &&
    options.coalesceKey === history.lastCoalesceKey &&
    history.lastRecordedAt !== null &&
    now - history.lastRecordedAt <= windowMs &&
    history.future.length === 0;
  if (coalesce) {
    return {
      ...history,
      present: next,
      lastRecordedAt: now,
    };
  }
  const limit = options.limit ?? editorHistoryLimit;
  const past = [...history.past, history.present].slice(-limit);
  return {
    past,
    present: next,
    future: [],
    lastCoalesceKey: options.coalesceKey ?? null,
    lastRecordedAt: now,
  };
}

// ↩️ 1 件前の編集状態へ戻す。戻せない場合はそのまま返す。
export function undoEditorHistory<T>(
  history: EditorHistory<T>,
): EditorHistory<T> {
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    lastCoalesceKey: null,
    lastRecordedAt: null,
  };
}

// ↪️ 取り消した編集を 1 件やり直す。できない場合はそのまま返す。
export function redoEditorHistory<T>(
  history: EditorHistory<T>,
): EditorHistory<T> {
  const next = history.future[0];
  if (next === undefined) return history;
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
    lastCoalesceKey: null,
    lastRecordedAt: null,
  };
}
