// 🔎 一覧検索のキーワード解釈
// 空白区切りの複数語（すべて含むもの）として扱い、
// "引用符" で囲んだ部分はそのままの並び、-語 は除外として扱う。
// モジュール一覧とマーケットプレイスで解釈をそろえる。

export type KeywordTerm = { text: string; negated: boolean };

// 📌 検索対象の1項目。kind は対象の種類、value は小文字化済みの値。
export type KeywordField = { kind: string; value: string };

export function parseKeywordTerms(q: string | undefined): KeywordTerm[] {
  if (!q) return [];
  const terms: KeywordTerm[] = [];
  for (const match of q.matchAll(/-?"([^"]+)"|-?\S+/g)) {
    const raw = match[0];
    const negated = raw.startsWith("-");
    const text = (match[1] ?? raw.slice(negated ? 1 : 0)).trim().toLowerCase();
    if (text) terms.push({ text, negated });
  }
  return terms;
}

// ✅ すべての肯定語を含み、除外語を含まないか。
export function keywordTermsMatch(
  fields: KeywordField[],
  terms: KeywordTerm[],
): boolean {
  return terms.every((term) => {
    const hit = fields.some((field) => field.value.includes(term.text));
    return term.negated ? !hit : hit;
  });
}

// ⭐ 関連度は種類ごとの重みで数え、完全一致と前方一致を重くする。
// 重みは呼び出し側が「目立つ場所ほど大きい」順に渡す。
export function keywordRelevanceScore(
  fields: KeywordField[],
  terms: KeywordTerm[],
  weights: Record<string, number>,
): number {
  let score = 0;
  for (const term of terms) {
    if (term.negated) continue;
    for (const field of fields) {
      if (!field.value.includes(term.text)) continue;
      const weight = weights[field.kind] ?? 5;
      score +=
        field.value === term.text
          ? weight * 2
          : field.value.startsWith(term.text)
            ? Math.ceil(weight * 1.5)
            : weight;
    }
  }
  return score;
}
