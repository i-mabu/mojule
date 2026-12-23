// 💾 レシピ編集の下書き自動保存
// 下書きはこのブラウザの localStorage だけに保存し、サーバーへは
// 送らない。保存済みレシピ・API 契約は変えず、再読み込み時は
// 形を検証できた下書きだけを復元する。

export interface DraftRecipeNode {
  id: string;
  moduleId: string;
  config?: Record<string, string>;
}

// 📝 下書きの対象になる編集中のレシピ状態。
// 実行用メッセージはレシピの一部ではないため含めない。
export interface RecipeDraftState {
  nodes: DraftRecipeNode[];
  recipeName: string;
  recipeTags: string;
  recipeTimeoutSeconds: string;
  context: string;
  branchValue: string;
  branchWhenTrue: string;
  branchWhenFalse: string;
  fetchUrl: string;
}

export interface RecipeDraft {
  version: 1;
  // 🕘 自動保存した時刻（ISO 8601）。
  savedAt: string;
  // 📌 未保存の編集か判定するための、保存・読み込み時点の状態。
  baseState: RecipeDraftState;
  state: RecipeDraftState;
}

// 💾 下書きの保存キー（ブラウザの localStorage のみ）。
export const draftStorageKey = "mojule.recipe-draft";
// ⏱️ 入力が止まってから自動保存するまでの待ち時間（ミリ秒）。
export const draftAutosaveDelayMs = 500;
// 📌 復元を受け付ける下書きの上限（壊れた・大きすぎる保存値を弾く）。
export const draftMaxNodes = 100;
export const draftMaxTextLength = 20000;
export const draftMaxSerializedLength = 200000;

export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type DraftLoadResult =
  | { status: "none" }
  | { status: "restored"; draft: RecipeDraft }
  | { status: "invalid" }
  | { status: "unavailable" };

// 🔎 保存値がレコード（配列でないオブジェクト）か確認する。
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 🔎 文字列が下書きとして受け付ける長さか確認する。
function isDraftText(value: unknown): value is string {
  return typeof value === "string" && value.length <= draftMaxTextLength;
}

// 🔎 ノード 1 件の形を検証し、余分な項目は落として返す。
function parseDraftNode(value: unknown): DraftRecipeNode | null {
  if (!isRecord(value)) return null;
  if (!isDraftText(value.id) || value.id.length === 0) return null;
  if (!isDraftText(value.moduleId) || value.moduleId.length === 0)
    return null;
  const node: DraftRecipeNode = { id: value.id, moduleId: value.moduleId };
  if (value.config !== undefined) {
    if (!isRecord(value.config)) return null;
    const config: Record<string, string> = {};
    for (const [key, entry] of Object.entries(value.config)) {
      if (!isDraftText(entry)) return null;
      config[key] = entry;
    }
    node.config = config;
  }
  return node;
}

// 🔎 編集中の状態の形を検証し、余分な項目は落として返す。
export function parseDraftState(value: unknown): RecipeDraftState | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.nodes) || value.nodes.length > draftMaxNodes)
    return null;
  const nodes: DraftRecipeNode[] = [];
  const ids = new Set<string>();
  for (const entry of value.nodes) {
    const node = parseDraftNode(entry);
    if (!node || ids.has(node.id)) return null;
    ids.add(node.id);
    nodes.push(node);
  }
  const fields = [
    "recipeName",
    "recipeTags",
    "recipeTimeoutSeconds",
    "context",
    "branchValue",
    "branchWhenTrue",
    "branchWhenFalse",
    "fetchUrl",
  ] as const;
  for (const field of fields) {
    if (!isDraftText(value[field])) return null;
  }
  return {
    nodes,
    recipeName: value.recipeName as string,
    recipeTags: value.recipeTags as string,
    recipeTimeoutSeconds: value.recipeTimeoutSeconds as string,
    context: value.context as string,
    branchValue: value.branchValue as string,
    branchWhenTrue: value.branchWhenTrue as string,
    branchWhenFalse: value.branchWhenFalse as string,
    fetchUrl: value.fetchUrl as string,
  };
}

// 📌 2 つの編集状態が同じ内容か比べる。
export function sameDraftState(
  left: RecipeDraftState,
  right: RecipeDraftState,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

// 📝 下書きを保存用の文字列にする。
export function serializeDraft(
  baseState: RecipeDraftState,
  state: RecipeDraftState,
  now: Date = new Date(),
): string {
  const draft: RecipeDraft = {
    version: 1,
    savedAt: now.toISOString(),
    baseState,
    state,
  };
  return JSON.stringify(draft);
}

// 🔎 保存済み下書きを検証して読み取る。
// 基準状態と同じ（未保存の編集が無い）ものは復元対象にしない。
export function parseDraft(raw: string | null): DraftLoadResult {
  if (raw === null) return { status: "none" };
  if (raw.length > draftMaxSerializedLength) return { status: "invalid" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }
  if (!isRecord(parsed) || parsed.version !== 1) return { status: "invalid" };
  if (
    typeof parsed.savedAt !== "string" ||
    Number.isNaN(Date.parse(parsed.savedAt))
  )
    return { status: "invalid" };
  const baseState = parseDraftState(parsed.baseState);
  const state = parseDraftState(parsed.state);
  if (!baseState || !state || sameDraftState(baseState, state))
    return { status: "invalid" };
  return {
    status: "restored",
    draft: { version: 1, savedAt: parsed.savedAt, baseState, state },
  };
}

// 💾 ブラウザ内の下書きを読み取る。保存領域が使えない場合は
// その旨を返し、画面側で復元できないことを表示できるようにする。
export function loadDraft(storage: DraftStorage): DraftLoadResult {
  try {
    return parseDraft(storage.getItem(draftStorageKey));
  } catch {
    return { status: "unavailable" };
  }
}

// 💾 下書きをブラウザ内へ保存する。成功したら保存時刻を返す。
export function saveDraft(
  storage: DraftStorage,
  baseState: RecipeDraftState,
  state: RecipeDraftState,
  now: Date = new Date(),
): string | null {
  try {
    const serialized = serializeDraft(baseState, state, now);
    if (serialized.length > draftMaxSerializedLength) return null;
    storage.setItem(draftStorageKey, serialized);
    return now.toISOString();
  } catch {
    return null;
  }
}

// 🧹 ブラウザ内の下書きを消す。消せたかどうかを返す。
export function clearDraft(storage: DraftStorage): boolean {
  try {
    storage.removeItem(draftStorageKey);
    return true;
  } catch {
    return false;
  }
}
