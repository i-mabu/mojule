// ✅ リクエスト入力のスキーマ（モジュール・マーケットプレイス一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery } from "./common";
import { recipeTagQuery } from "./recipe-list";

// 🧩 入出力の形区分と入力／出力／ポート総数などの条件の矛盾を判定する。
function shapeConflicts(query: {
  shape?: string;
  minInputs?: number;
  maxInputs?: number;
  minOutputs?: number;
  maxOutputs?: number;
  minPorts?: number;
  maxPorts?: number;
  minRequiredInputs?: number;
  minOptionalInputs?: number;
  hasRequiredInput?: boolean;
  inputPortType?: string;
  outputPortType?: string;
  minTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
}): boolean {
  if (!query.shape) return false;
  const [input, output] = query.shape.split("-");
  const bucketConflicts = (
    bucket: string,
    min: number | undefined,
    max: number | undefined,
  ) =>
    (bucket === "none" && (min || 0) > 0) ||
    (bucket === "single" && ((min || 0) > 1 || max === 0)) ||
    (bucket === "multi" && max !== undefined && max < 2);
  const minTotal =
    (input === "multi" ? 2 : input === "single" ? 1 : 0) +
    (output === "multi" ? 2 : output === "single" ? 1 : 0);
  const maxTotal =
    input === "multi" || output === "multi"
      ? undefined
      : (input === "single" ? 1 : 0) + (output === "single" ? 1 : 0);
  return (
    bucketConflicts(input, query.minInputs, query.maxInputs) ||
    bucketConflicts(output, query.minOutputs, query.maxOutputs) ||
    (query.maxPorts !== undefined && query.maxPorts < minTotal) ||
    (maxTotal !== undefined && (query.minPorts || 0) > maxTotal) ||
    (input === "none" &&
      ((query.minRequiredInputs || 0) > 0 ||
        (query.minOptionalInputs || 0) > 0 ||
        query.hasRequiredInput === true ||
        query.inputPortType !== undefined)) ||
    (input === "single" &&
      ((query.minRequiredInputs || 0) > 1 ||
        (query.minOptionalInputs || 0) > 1)) ||
    (output === "none" && query.outputPortType !== undefined) ||
    (query.shape === "none-none" &&
      ((query.minTotalPortNameLength || 0) > 0 ||
        (query.minTotalPortDescriptionLength || 0) > 0 ||
        (query.minLongestPortDescriptionLength || 0) > 0))
  );
}


// 🔤 名前・説明・ID の合計／最長項目と個別の文字数範囲、逆転した範囲は矛盾する。
function totalLongestLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const allMaxes = maxes.every((value) => value !== undefined);
  return (
    (query.minTotalLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minTotalLength > query.maxTotalLength) ||
    (query.minLongestLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minLongestLength > query.maxLongestLength) ||
    (query.maxTotalLength !== undefined && sumMins > query.maxTotalLength) ||
    (query.minTotalLength !== undefined &&
      allMaxes &&
      query.minTotalLength >
        maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (query.maxLongestLength !== undefined &&
      mins.some(
        (value) => value !== undefined && value > query.maxLongestLength!,
      )) ||
    (query.minLongestLength !== undefined &&
      allMaxes &&
      query.minLongestLength > Math.max(...maxes.map((v) => v ?? 0))) ||
    (query.minLongestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minLongestLength > query.maxTotalLength) ||
    (query.minTotalLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength > query.maxLongestLength * 3)
  );
}

// 🧩 モジュールの詳細区分（必須入力×JSON×text ポートの有無）と
// 必須入力・複合区分・ポート型・ポート数の条件は矛盾する。
function moduleDetailConflicts(query: {
  detailCategory?: string;
  excludeDetailCategory?: string;
  hasRequiredInput?: boolean;
  profile?: string;
  portType?: string;
  excludePortType?: string;
  inputPortType?: string;
  outputPortType?: string;
  shape?: string;
  minPorts?: number;
  maxPorts?: number;
  minInputs?: number;
  minOutputs?: number;
  minRequiredInputs?: number;
  maxRequiredInputs?: number;
  minTextPorts?: number;
  maxTextPorts?: number;
  minJsonPorts?: number;
  maxJsonPorts?: number;
  minTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
}): boolean {
  if (!query.detailCategory) return false;
  const [required, json, text] = query.detailCategory.split("-");
  const profile = query.profile?.split("-");
  const present = (json === "json" ? 1 : 0) + (text === "text" ? 1 : 0);
  return (
    query.detailCategory === query.excludeDetailCategory ||
    (required === "required" &&
      (query.hasRequiredInput === false || query.maxRequiredInputs === 0)) ||
    (required === "optional" &&
      (query.hasRequiredInput === true ||
        (query.minRequiredInputs || 0) > 0)) ||
    (profile !== undefined &&
      (profile[0] !== required ||
        (profile[1] === "json" && json !== "json") ||
        (profile[1] === "text" && json === "json"))) ||
    (json === "json" &&
      (query.excludePortType === "json" || query.maxJsonPorts === 0)) ||
    (json === "nojson" &&
      (query.portType === "json" ||
        (query.minJsonPorts || 0) > 0 ||
        query.inputPortType === "json" ||
        query.outputPortType === "json")) ||
    (text === "text" &&
      (query.excludePortType === "text" || query.maxTextPorts === 0)) ||
    (text === "notext" &&
      (query.portType === "text" ||
        (query.minTextPorts || 0) > 0 ||
        query.inputPortType === "text" ||
        query.outputPortType === "text")) ||
    (query.maxPorts !== undefined && query.maxPorts < present) ||
    (present === 0 &&
      ((query.minPorts || 0) > 0 ||
        (query.minInputs || 0) > 0 ||
        (query.minOutputs || 0) > 0 ||
        query.portType !== undefined ||
        query.inputPortType !== undefined ||
        query.outputPortType !== undefined ||
        (query.minTotalPortNameLength || 0) > 0 ||
        (query.minTotalPortDescriptionLength || 0) > 0 ||
        (query.minLongestPortDescriptionLength || 0) > 0)) ||
    (query.shape === "none-none" && present > 0) ||
    (query.shape?.startsWith("none-") === true && required === "required")
  );
}

// 🧩 マーケットプレイスの詳細区分（出所×追加可否×タグの有無）と
// 出所・追加可否・複合区分・タグの条件は矛盾する。
function marketplaceDetailConflicts(query: {
  detailCategory?: string;
  excludeDetailCategory?: string;
  source?: string;
  excludeSource?: string;
  available?: boolean;
  profile?: string;
  hasTags?: boolean;
  tag?: string[];
  minTags?: number;
  maxTags?: number;
  minLongestTagLength?: number;
  maxLongestTagLength?: number;
}): boolean {
  if (!query.detailCategory) return false;
  const [source, available, tagged] = query.detailCategory.split("-");
  const profile = query.profile?.split("-");
  return (
    query.detailCategory === query.excludeDetailCategory ||
    (query.source !== undefined && query.source !== source) ||
    query.excludeSource === source ||
    (query.available !== undefined &&
      query.available !== (available === "available")) ||
    (profile !== undefined &&
      (profile[0] !== source || profile[1] !== available)) ||
    (tagged === "tagged" &&
      (query.hasTags === false ||
        query.maxTags === 0 ||
        query.maxLongestTagLength === 0)) ||
    (tagged === "untagged" &&
      (query.hasTags === true ||
        (query.minTags || 0) > 0 ||
        (query.tag || []).length > 0 ||
        (query.minLongestTagLength || 0) > 0))
  );
}


// 🧩 拡張区分・ID区分数・最短項目と既存条件の矛盾を判定する。
function shortestLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  return (
    (query.minShortestLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.minShortestLength > query.maxShortestLength) ||
    (query.maxShortestLength !== undefined &&
      mins.every((value) => value !== undefined) &&
      Math.min(...mins.map((value) => value ?? 0)) > query.maxShortestLength) ||
    (query.minShortestLength !== undefined &&
      maxes.some((value) => value !== undefined && query.minShortestLength! > value)) ||
    (query.minShortestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minShortestLength * 3 > query.maxTotalLength) ||
    (query.minShortestLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minShortestLength > query.maxLongestLength)
  );
}
function idSegmentsConflicts(query: {
  idSegments?: number;
  excludeIdSegments?: number;
  maxIdLength?: number;
}): boolean {
  return (
    (query.idSegments !== undefined &&
      query.idSegments === query.excludeIdSegments) ||
    (query.idSegments !== undefined &&
      query.maxIdLength !== undefined &&
      query.maxIdLength < query.idSegments * 2 - 1)
  );
}
function moduleExtendedConflicts(query: {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  detailCategory?: string;
  excludeDetailCategory?: string;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minShortestLength?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeExtendedCategory;
  const excludedDetail = excluded?.replace(/-(described|plain)$/, "");
  const excludedDescribed = excluded?.endsWith("-described");
  if (
    excluded &&
    query.detailCategory === excludedDetail &&
    (excludedDescribed
      ? (query.minDescriptionLength || 0) > 0
      : query.maxDescriptionLength === 0)
  )
    return true;
  if (!query.extendedCategory) return false;
  const detail = query.extendedCategory.replace(/-(described|plain)$/, "");
  const described = query.extendedCategory.endsWith("-described");
  return (
    query.extendedCategory === query.excludeExtendedCategory ||
    (query.detailCategory !== undefined && query.detailCategory !== detail) ||
    query.excludeDetailCategory === detail ||
    moduleDetailConflicts({ ...query, detailCategory: detail }) ||
    (described &&
      (query.maxDescriptionLength === 0 ||
        query.maxDescriptionWords === 0)) ||
    (!described &&
      ((query.minDescriptionLength || 0) > 0 ||
        (query.minShortestLength || 0) > 0 ||
        (query.minDescriptionWords || 0) > 0))
  );
}
function marketplaceExtendedConflicts(query: {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  detailCategory?: string;
  excludeDetailCategory?: string;
  hasModuleId?: boolean;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeExtendedCategory;
  const excludedDetail = excluded?.replace(/-(linked|unlinked)$/, "");
  if (
    excluded &&
    query.detailCategory === excludedDetail &&
    query.hasModuleId !== undefined &&
    query.hasModuleId === excluded.endsWith("-linked")
  )
    return true;
  if (!query.extendedCategory) return false;
  const detail = query.extendedCategory.replace(/-(linked|unlinked)$/, "");
  const linked = query.extendedCategory.endsWith("-linked");
  return (
    query.extendedCategory === query.excludeExtendedCategory ||
    (query.detailCategory !== undefined && query.detailCategory !== detail) ||
    query.excludeDetailCategory === detail ||
    marketplaceDetailConflicts({ ...query, detailCategory: detail }) ||
    (query.hasModuleId !== undefined && query.hasModuleId !== linked)
  );
}


// 🔤 文字数差（最長−最短）と個別・合計・最長・最短の矛盾を判定する。
function lengthSpreadConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  const minSpread = query.minLengthSpread;
  const maxSpread = query.maxLengthSpread;
  return (
    (minSpread !== undefined &&
      maxSpread !== undefined &&
      minSpread > maxSpread) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      minSpread > query.maxLongestLength) ||
    (minSpread !== undefined &&
      query.maxTotalLength !== undefined &&
      minSpread > query.maxTotalLength) ||
    (minSpread !== undefined &&
      maxes.every((value) => value !== undefined) &&
      minSpread > Math.max(...maxes.map((v) => v ?? 0))) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minShortestLength !== undefined &&
      minSpread > query.maxLongestLength - query.minShortestLength) ||
    (minSpread !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minShortestLength !== undefined &&
      minSpread + query.minShortestLength * 3 > query.maxTotalLength) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength !== undefined &&
      minSpread + query.minTotalLength > query.maxLongestLength * 3) ||
    (maxSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxShortestLength !== undefined &&
      maxSpread < query.minLongestLength - query.maxShortestLength) ||
    (maxSpread !== undefined &&
      mins.some(
        (min, index) =>
          min !== undefined &&
          maxes.some(
            (max, other) =>
              index !== other && max !== undefined && min - max > maxSpread,
          ),
      )) ||
    (maxSpread !== undefined &&
      query.minTotalLength !== undefined &&
      query.maxShortestLength !== undefined &&
      maxSpread * 2 + query.maxShortestLength * 3 < query.minTotalLength) ||
    (maxSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      maxSpread * 2 + query.maxTotalLength < query.minLongestLength * 3)
  );
}
// 🔢 IDの最初／最後の区分の文字数と区分数・ID文字数の矛盾を判定する。
function idSegmentLengthConflicts(query: {
  idSegments?: number;
  excludeIdSegments?: number;
  minIdLength?: number;
  maxIdLength?: number;
  idFirstSegmentLength?: number;
  excludeIdFirstSegmentLength?: number;
  idLastSegmentLength?: number;
  excludeIdLastSegmentLength?: number;
}): boolean {
  const first = query.idFirstSegmentLength;
  const last = query.idLastSegmentLength;
  const segments = query.idSegments;
  // 💡 区分が1つだけなら最初と最後は同じ区分になる。
  const single = segments === 1;
  const minIdFromSegments =
    first !== undefined && last !== undefined
      ? single
        ? first
        : first + last + 1 + Math.max(0, (segments ?? 2) - 2) * 2
      : first !== undefined || last !== undefined
        ? (first ?? last ?? 0) + Math.max(0, (segments ?? 1) - 1) * 2
        : undefined;
  return (
    (first !== undefined && first === query.excludeIdFirstSegmentLength) ||
    (last !== undefined && last === query.excludeIdLastSegmentLength) ||
    (single && first !== undefined && last !== undefined && first !== last) ||
    (single &&
      first !== undefined &&
      first === query.excludeIdLastSegmentLength) ||
    (single &&
      last !== undefined &&
      last === query.excludeIdFirstSegmentLength) ||
    (query.maxIdLength !== undefined &&
      minIdFromSegments !== undefined &&
      query.maxIdLength < minIdFromSegments) ||
    (single &&
      first !== undefined &&
      query.minIdLength !== undefined &&
      query.minIdLength > first) ||
    (single &&
      last !== undefined &&
      query.minIdLength !== undefined &&
      query.minIdLength > last)
  );
}
// 🧩 全区分（拡張区分×名前の空白の有無）と既存条件の矛盾を判定する。
function moduleFullConflicts(query: {
  fullCategory?: string;
  excludeFullCategory?: string;
  extendedCategory?: string;
  maxNameLength?: number;
  minNameWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeFullCategory;
  const excludedExtended = excluded?.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    query.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    query.maxNameLength === 0
  )
    return true;
  if (!query.fullCategory) return false;
  const extended = query.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = query.fullCategory.endsWith("-spaced");
  return (
    query.fullCategory === query.excludeFullCategory ||
    (query.extendedCategory !== undefined &&
      query.extendedCategory !== extended) ||
    moduleExtendedConflicts({ ...query, extendedCategory: extended }) ||
    (spaced && query.maxNameLength === 0) ||
    (!spaced && (query.minNameWords || 0) >= 2)
  );
}
function marketplaceFullConflicts(query: {
  fullCategory?: string;
  excludeFullCategory?: string;
  extendedCategory?: string;
  maxNameLength?: number;
  minNameWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeFullCategory;
  const excludedExtended = excluded?.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    query.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    query.maxNameLength === 0
  )
    return true;
  if (!query.fullCategory) return false;
  const extended = query.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = query.fullCategory.endsWith("-spaced");
  return (
    query.fullCategory === query.excludeFullCategory ||
    (query.extendedCategory !== undefined &&
      query.extendedCategory !== extended) ||
    marketplaceExtendedConflicts({ ...query, extendedCategory: extended }) ||
    (spaced && query.maxNameLength === 0) ||
    (!spaced && (query.minNameWords || 0) >= 2)
  );
}

// 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾を判定する。
function medianLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  return (
    (query.minMedianLength !== undefined &&
      query.maxMedianLength !== undefined &&
      query.minMedianLength > query.maxMedianLength) ||
    (query.minMedianLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minMedianLength > query.maxLongestLength) ||
    (query.maxMedianLength !== undefined &&
      query.minShortestLength !== undefined &&
      query.maxMedianLength < query.minShortestLength) ||
    (query.minMedianLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minMedianLength * 2 > query.maxTotalLength) ||
    (query.maxMedianLength !== undefined &&
      query.minTotalLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength >
        query.maxMedianLength * 2 + query.maxLongestLength) ||
    (query.minMedianLength !== undefined &&
      maxes.filter(
        (value) => value !== undefined && value < query.minMedianLength!,
      ).length >= 2) ||
    (query.maxMedianLength !== undefined &&
      mins.filter(
        (value) => value !== undefined && value > query.maxMedianLength!,
      ).length >= 2) ||
    (query.maxLengthSpread !== undefined &&
      query.minMedianLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.maxLengthSpread <
        query.minMedianLength - query.maxShortestLength) ||
    (query.maxMedianLength !== undefined &&
      query.maxLengthSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxMedianLength + query.maxLengthSpread <
        query.minLongestLength)
  );
}
// 🔤 名前・説明の単語数と文字数の矛盾を判定する。
function wordCountConflicts(query: {
  minDescriptionLength?: number;
  maxNameLength?: number;
  maxDescriptionLength?: number;
  minNameWords?: number;
  maxNameWords?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
}): boolean {
  return (
    (query.minNameWords !== undefined &&
      query.maxNameWords !== undefined &&
      query.minNameWords > query.maxNameWords) ||
    (query.minDescriptionWords !== undefined &&
      query.maxDescriptionWords !== undefined &&
      query.minDescriptionWords > query.maxDescriptionWords) ||
    query.maxNameWords === 0 ||
    ((query.minNameWords || 0) > 0 &&
      query.maxNameLength !== undefined &&
      query.maxNameLength < 2 * (query.minNameWords || 0) - 1) ||
    ((query.minDescriptionWords || 0) > 0 &&
      query.maxDescriptionLength !== undefined &&
      query.maxDescriptionLength <
        2 * (query.minDescriptionWords || 0) - 1) ||
    (query.maxDescriptionWords === 0 &&
      (query.minDescriptionLength || 0) > 0)
  );
}
// 🔢 カテゴリ・版の文字数と完全一致・除外の矛盾を判定する。
function categoryVersionLengthConflicts(query: {
  category?: string;
  excludeCategory?: string;
  version?: string;
  excludeVersion?: string;
  categoryLength?: number;
  excludeCategoryLength?: number;
  versionLength?: number;
  excludeVersionLength?: number;
}): boolean {
  const length = (value: string) => [...value].length;
  return (
    (query.categoryLength !== undefined &&
      query.categoryLength === query.excludeCategoryLength) ||
    (query.versionLength !== undefined &&
      query.versionLength === query.excludeVersionLength) ||
    (query.category !== undefined &&
      query.categoryLength !== undefined &&
      length(query.category) !== query.categoryLength) ||
    (query.category !== undefined &&
      query.excludeCategoryLength !== undefined &&
      length(query.category) === query.excludeCategoryLength) ||
    (query.excludeCategory !== undefined &&
      query.categoryLength !== undefined &&
      length(query.excludeCategory) === query.categoryLength &&
      // 💡 同じ文字数の別カテゴリが残る場合は矛盾ではない。
      ["input", "knowledge", "reasoning", "transform", "control", "output"].filter(
        (category) => length(category) === query.categoryLength,
      ).length === 1) ||
    (query.version !== undefined &&
      query.versionLength !== undefined &&
      length(query.version) !== query.versionLength) ||
    (query.version !== undefined &&
      query.excludeVersionLength !== undefined &&
      length(query.version) === query.excludeVersionLength)
  );
}
// 🧩 完全区分（全区分×説明の空白の有無）と既存条件の矛盾を判定する。
function moduleCompleteConflicts(query: {
  completeCategory?: string;
  excludeCompleteCategory?: string;
  fullCategory?: string;
  excludeFullCategory?: string;
  maxDescriptionLength?: number;
  minDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeCompleteCategory;
  const excludedFull = excluded?.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    query.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    (excludedFull?.includes("-plain-") || query.maxDescriptionLength === 0)
  )
    return true;
  if (!query.completeCategory) return false;
  const full = query.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = query.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    query.completeCategory === query.excludeCompleteCategory ||
    (query.fullCategory !== undefined && query.fullCategory !== full) ||
    query.excludeFullCategory === full ||
    moduleFullConflicts({ ...query, fullCategory: full }) ||
    (descriptionSpaced &&
      (full.includes("-plain-") || query.maxDescriptionLength === 0)) ||
    (!descriptionSpaced && (query.minDescriptionWords || 0) >= 2)
  );
}
function marketplaceCompleteConflicts(query: {
  completeCategory?: string;
  excludeCompleteCategory?: string;
  fullCategory?: string;
  excludeFullCategory?: string;
  maxDescriptionLength?: number;
  minDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeCompleteCategory;
  const excludedFull = excluded?.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    query.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    query.maxDescriptionLength === 0
  )
    return true;
  if (!query.completeCategory) return false;
  const full = query.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = query.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    query.completeCategory === query.excludeCompleteCategory ||
    (query.fullCategory !== undefined && query.fullCategory !== full) ||
    query.excludeFullCategory === full ||
    marketplaceFullConflicts({ ...query, fullCategory: full }) ||
    (descriptionSpaced && query.maxDescriptionLength === 0) ||
    (!descriptionSpaced && (query.minDescriptionWords || 0) >= 2)
  );
}

// 🧩 モジュール一覧の絞り込み。q は空白区切りの複数語・"引用句"・
// -語の除外として解釈し、対象は match で選べる。category /
// excludeCategory は完全一致、ポート型・必須入力・ポート総数でも絞れる。
export const moduleCategoryQuery = z.enum([
  "input",
  "knowledge",
  "reasoning",
  "transform",
  "control",
  "output",
]);
export const moduleListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    category: moduleCategoryQuery.optional(),
    // 🚫 除外カテゴリ（このカテゴリを除く）。
    excludeCategory: moduleCategoryQuery.optional(),
    // 🔎 キーワードの対象。省略時はすべて（ポートを含む）。
    match: z
      .enum(["all", "name", "description", "id", "category", "port"])
      .optional(),
    // 🔌 入力か出力にこの型のポートを持つものだけ。
    portType: z.enum(["text", "json"]).optional(),
    // 🚫 除外ポート型（この型のポートを持つものを除く）。
    excludePortType: z.enum(["text", "json"]).optional(),
    // 📌 必須入力ポートの有無。
    hasRequiredInput: booleanQuery.optional(),
    // 🏷️ 版の完全一致と除外版。
    version: z.string().trim().min(1).max(64).optional(),
    excludeVersion: z.string().trim().min(1).max(64).optional(),
    // 🔌 入力／出力ポート型と除外。
    inputPortType: z.enum(["text", "json"]).optional(),
    excludeInputPortType: z.enum(["text", "json"]).optional(),
    outputPortType: z.enum(["text", "json"]).optional(),
    excludeOutputPortType: z.enum(["text", "json"]).optional(),
    // 🔢 必須入力ポート数と名前／説明文字数の範囲。
    minRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    minNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    // 🔢 ポート総数（入力＋出力）の範囲。
    minPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🔢 入力・出力ポート数の範囲。
    minInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxInputs: z.coerce.number().int().min(0).max(100).optional(),
    minOutputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOutputs: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 複合区分（必須入力の有無×JSON ポートの有無）と除外。
    profile: z
      .enum([
        "required-json",
        "required-text",
        "optional-json",
        "optional-text",
      ])
      .optional(),
    excludeProfile: z
      .enum([
        "required-json",
        "required-text",
        "optional-json",
        "optional-text",
      ])
      .optional(),
    // 🔢 ID・最長ポート名の文字数、任意入力・text／json ポート数の範囲。
    minIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    minLongestPortNameLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxLongestPortNameLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    minOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    minTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    minJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
    shape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    excludeShape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
    minTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    minTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    minLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 詳細区分（必須入力×JSON×text ポートの有無）とその除外。
    detailCategory: z
        .enum([
          "required-json-text",
          "required-json-notext",
          "required-nojson-text",
          "required-nojson-notext",
          "optional-json-text",
          "optional-json-notext",
          "optional-nojson-text",
          "optional-nojson-notext",
        ])
        .optional(),
    excludeDetailCategory: z
        .enum([
          "required-json-text",
          "required-json-notext",
          "required-nojson-text",
          "required-nojson-notext",
          "optional-json-text",
          "optional-json-notext",
          "optional-nojson-text",
          "optional-nojson-notext",
        ])
        .optional(),
    // 🔤 名前・説明・ID の合計／最長項目の文字数範囲（コードポイント数）。
    minTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 拡張区分（詳細区分×説明の有無）とその除外。
    extendedCategory: z
        .enum([
          "required-json-text-described",
          "required-json-text-plain",
          "required-json-notext-described",
          "required-json-notext-plain",
          "required-nojson-text-described",
          "required-nojson-text-plain",
          "required-nojson-notext-described",
          "required-nojson-notext-plain",
          "optional-json-text-described",
          "optional-json-text-plain",
          "optional-json-notext-described",
          "optional-json-notext-plain",
          "optional-nojson-text-described",
          "optional-nojson-text-plain",
          "optional-nojson-notext-described",
          "optional-nojson-notext-plain",
        ])
        .optional(),
    excludeExtendedCategory: z
        .enum([
          "required-json-text-described",
          "required-json-text-plain",
          "required-json-notext-described",
          "required-json-notext-plain",
          "required-nojson-text-described",
          "required-nojson-text-plain",
          "required-nojson-notext-described",
          "required-nojson-notext-plain",
          "optional-json-text-described",
          "optional-json-text-plain",
          "optional-json-notext-described",
          "optional-json-notext-plain",
          "optional-nojson-text-described",
          "optional-nojson-text-plain",
          "optional-nojson-notext-described",
          "optional-nojson-notext-plain",
        ])
        .optional(),
    // 🔢 IDの区分数（ドット区切り）とその除外。
    idSegments: z.coerce.number().int().min(1).max(10).optional(),
    excludeIdSegments: z.coerce.number().int().min(1).max(10).optional(),
    // 🔤 名前・説明・ID の最短項目の文字数範囲。
    minShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）とその除外。
    fullCategory: z
        .enum([
          "required-json-text-described-spaced",
          "required-json-text-described-compact",
          "required-json-text-plain-spaced",
          "required-json-text-plain-compact",
          "required-json-notext-described-spaced",
          "required-json-notext-described-compact",
          "required-json-notext-plain-spaced",
          "required-json-notext-plain-compact",
          "required-nojson-text-described-spaced",
          "required-nojson-text-described-compact",
          "required-nojson-text-plain-spaced",
          "required-nojson-text-plain-compact",
          "required-nojson-notext-described-spaced",
          "required-nojson-notext-described-compact",
          "required-nojson-notext-plain-spaced",
          "required-nojson-notext-plain-compact",
          "optional-json-text-described-spaced",
          "optional-json-text-described-compact",
          "optional-json-text-plain-spaced",
          "optional-json-text-plain-compact",
          "optional-json-notext-described-spaced",
          "optional-json-notext-described-compact",
          "optional-json-notext-plain-spaced",
          "optional-json-notext-plain-compact",
          "optional-nojson-text-described-spaced",
          "optional-nojson-text-described-compact",
          "optional-nojson-text-plain-spaced",
          "optional-nojson-text-plain-compact",
          "optional-nojson-notext-described-spaced",
          "optional-nojson-notext-described-compact",
          "optional-nojson-notext-plain-spaced",
          "optional-nojson-notext-plain-compact",
        ])
        .optional(),
    // 🚫 除外全区分。
    excludeFullCategory: z
        .enum([
          "required-json-text-described-spaced",
          "required-json-text-described-compact",
          "required-json-text-plain-spaced",
          "required-json-text-plain-compact",
          "required-json-notext-described-spaced",
          "required-json-notext-described-compact",
          "required-json-notext-plain-spaced",
          "required-json-notext-plain-compact",
          "required-nojson-text-described-spaced",
          "required-nojson-text-described-compact",
          "required-nojson-text-plain-spaced",
          "required-nojson-text-plain-compact",
          "required-nojson-notext-described-spaced",
          "required-nojson-notext-described-compact",
          "required-nojson-notext-plain-spaced",
          "required-nojson-notext-plain-compact",
          "optional-json-text-described-spaced",
          "optional-json-text-described-compact",
          "optional-json-text-plain-spaced",
          "optional-json-text-plain-compact",
          "optional-json-notext-described-spaced",
          "optional-json-notext-described-compact",
          "optional-json-notext-plain-spaced",
          "optional-json-notext-plain-compact",
          "optional-nojson-text-described-spaced",
          "optional-nojson-text-described-compact",
          "optional-nojson-text-plain-spaced",
          "optional-nojson-text-plain-compact",
          "optional-nojson-notext-described-spaced",
          "optional-nojson-notext-described-compact",
          "optional-nojson-notext-plain-spaced",
          "optional-nojson-notext-plain-compact",
        ])
        .optional(),
    // 🔢 IDの最初／最後の区分の文字数とその除外（日時記録が無い代替）。
    idFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    idLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 完全区分（全区分×説明の空白の有無）とその除外。
    completeCategory: z
        .enum([
          "required-json-text-described-spaced-description-spaced",
          "required-json-text-described-spaced-description-compact",
          "required-json-text-described-compact-description-spaced",
          "required-json-text-described-compact-description-compact",
          "required-json-text-plain-spaced-description-spaced",
          "required-json-text-plain-spaced-description-compact",
          "required-json-text-plain-compact-description-spaced",
          "required-json-text-plain-compact-description-compact",
          "required-json-notext-described-spaced-description-spaced",
          "required-json-notext-described-spaced-description-compact",
          "required-json-notext-described-compact-description-spaced",
          "required-json-notext-described-compact-description-compact",
          "required-json-notext-plain-spaced-description-spaced",
          "required-json-notext-plain-spaced-description-compact",
          "required-json-notext-plain-compact-description-spaced",
          "required-json-notext-plain-compact-description-compact",
          "required-nojson-text-described-spaced-description-spaced",
          "required-nojson-text-described-spaced-description-compact",
          "required-nojson-text-described-compact-description-spaced",
          "required-nojson-text-described-compact-description-compact",
          "required-nojson-text-plain-spaced-description-spaced",
          "required-nojson-text-plain-spaced-description-compact",
          "required-nojson-text-plain-compact-description-spaced",
          "required-nojson-text-plain-compact-description-compact",
          "required-nojson-notext-described-spaced-description-spaced",
          "required-nojson-notext-described-spaced-description-compact",
          "required-nojson-notext-described-compact-description-spaced",
          "required-nojson-notext-described-compact-description-compact",
          "required-nojson-notext-plain-spaced-description-spaced",
          "required-nojson-notext-plain-spaced-description-compact",
          "required-nojson-notext-plain-compact-description-spaced",
          "required-nojson-notext-plain-compact-description-compact",
          "optional-json-text-described-spaced-description-spaced",
          "optional-json-text-described-spaced-description-compact",
          "optional-json-text-described-compact-description-spaced",
          "optional-json-text-described-compact-description-compact",
          "optional-json-text-plain-spaced-description-spaced",
          "optional-json-text-plain-spaced-description-compact",
          "optional-json-text-plain-compact-description-spaced",
          "optional-json-text-plain-compact-description-compact",
          "optional-json-notext-described-spaced-description-spaced",
          "optional-json-notext-described-spaced-description-compact",
          "optional-json-notext-described-compact-description-spaced",
          "optional-json-notext-described-compact-description-compact",
          "optional-json-notext-plain-spaced-description-spaced",
          "optional-json-notext-plain-spaced-description-compact",
          "optional-json-notext-plain-compact-description-spaced",
          "optional-json-notext-plain-compact-description-compact",
          "optional-nojson-text-described-spaced-description-spaced",
          "optional-nojson-text-described-spaced-description-compact",
          "optional-nojson-text-described-compact-description-spaced",
          "optional-nojson-text-described-compact-description-compact",
          "optional-nojson-text-plain-spaced-description-spaced",
          "optional-nojson-text-plain-spaced-description-compact",
          "optional-nojson-text-plain-compact-description-spaced",
          "optional-nojson-text-plain-compact-description-compact",
          "optional-nojson-notext-described-spaced-description-spaced",
          "optional-nojson-notext-described-spaced-description-compact",
          "optional-nojson-notext-described-compact-description-spaced",
          "optional-nojson-notext-described-compact-description-compact",
          "optional-nojson-notext-plain-spaced-description-spaced",
          "optional-nojson-notext-plain-spaced-description-compact",
          "optional-nojson-notext-plain-compact-description-spaced",
          "optional-nojson-notext-plain-compact-description-compact",
        ])
        .optional(),
    // 🚫 除外完全区分。
    excludeCompleteCategory: z
        .enum([
          "required-json-text-described-spaced-description-spaced",
          "required-json-text-described-spaced-description-compact",
          "required-json-text-described-compact-description-spaced",
          "required-json-text-described-compact-description-compact",
          "required-json-text-plain-spaced-description-spaced",
          "required-json-text-plain-spaced-description-compact",
          "required-json-text-plain-compact-description-spaced",
          "required-json-text-plain-compact-description-compact",
          "required-json-notext-described-spaced-description-spaced",
          "required-json-notext-described-spaced-description-compact",
          "required-json-notext-described-compact-description-spaced",
          "required-json-notext-described-compact-description-compact",
          "required-json-notext-plain-spaced-description-spaced",
          "required-json-notext-plain-spaced-description-compact",
          "required-json-notext-plain-compact-description-spaced",
          "required-json-notext-plain-compact-description-compact",
          "required-nojson-text-described-spaced-description-spaced",
          "required-nojson-text-described-spaced-description-compact",
          "required-nojson-text-described-compact-description-spaced",
          "required-nojson-text-described-compact-description-compact",
          "required-nojson-text-plain-spaced-description-spaced",
          "required-nojson-text-plain-spaced-description-compact",
          "required-nojson-text-plain-compact-description-spaced",
          "required-nojson-text-plain-compact-description-compact",
          "required-nojson-notext-described-spaced-description-spaced",
          "required-nojson-notext-described-spaced-description-compact",
          "required-nojson-notext-described-compact-description-spaced",
          "required-nojson-notext-described-compact-description-compact",
          "required-nojson-notext-plain-spaced-description-spaced",
          "required-nojson-notext-plain-spaced-description-compact",
          "required-nojson-notext-plain-compact-description-spaced",
          "required-nojson-notext-plain-compact-description-compact",
          "optional-json-text-described-spaced-description-spaced",
          "optional-json-text-described-spaced-description-compact",
          "optional-json-text-described-compact-description-spaced",
          "optional-json-text-described-compact-description-compact",
          "optional-json-text-plain-spaced-description-spaced",
          "optional-json-text-plain-spaced-description-compact",
          "optional-json-text-plain-compact-description-spaced",
          "optional-json-text-plain-compact-description-compact",
          "optional-json-notext-described-spaced-description-spaced",
          "optional-json-notext-described-spaced-description-compact",
          "optional-json-notext-described-compact-description-spaced",
          "optional-json-notext-described-compact-description-compact",
          "optional-json-notext-plain-spaced-description-spaced",
          "optional-json-notext-plain-spaced-description-compact",
          "optional-json-notext-plain-compact-description-spaced",
          "optional-json-notext-plain-compact-description-compact",
          "optional-nojson-text-described-spaced-description-spaced",
          "optional-nojson-text-described-spaced-description-compact",
          "optional-nojson-text-described-compact-description-spaced",
          "optional-nojson-text-described-compact-description-compact",
          "optional-nojson-text-plain-spaced-description-spaced",
          "optional-nojson-text-plain-spaced-description-compact",
          "optional-nojson-text-plain-compact-description-spaced",
          "optional-nojson-text-plain-compact-description-compact",
          "optional-nojson-notext-described-spaced-description-spaced",
          "optional-nojson-notext-described-spaced-description-compact",
          "optional-nojson-notext-described-compact-description-spaced",
          "optional-nojson-notext-described-compact-description-compact",
          "optional-nojson-notext-plain-spaced-description-spaced",
          "optional-nojson-notext-plain-spaced-description-compact",
          "optional-nojson-notext-plain-compact-description-spaced",
          "optional-nojson-notext-plain-compact-description-compact",
        ])
        .optional(),
    // 🔢 カテゴリ・版の文字数とその除外（日時記録が無い代替）。
    categoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeCategoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    versionLength: z.coerce.number().int().min(0).max(10000).optional(),
    excludeVersionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明・ID の中央値項目の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明の単語数の範囲。
    minNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    // ↕️ 並び順。省略時はレジストリ登録順。
    sort: z
      .enum([
        "registry",
        "relevance",
        "name-asc",
        "name-desc",
        "category",
        "id-asc",
        "id-desc",
        "ports-asc",
        "ports-desc",
        "inputs-asc",
        "inputs-desc",
        "outputs-asc",
        "outputs-desc",
        "category-desc",
        "version-asc",
        "version-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "required-inputs-asc",
        "required-inputs-desc",
        "required-first",
        "optional-first",
        "profile",
        "profile-desc",
        "id-length-asc",
        "id-length-desc",
        "longest-port-name-asc",
        "longest-port-name-desc",
        "optional-inputs-asc",
        "optional-inputs-desc",
        "text-ports-asc",
        "text-ports-desc",
        "json-ports-asc",
        "json-ports-desc",
        "shape",
        "shape-desc",
        "total-port-name-asc",
        "total-port-name-desc",
        "total-port-description-asc",
        "total-port-description-desc",
        "longest-port-description-asc",
        "longest-port-description-desc",
        "detail-category",
        "detail-category-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "id-segments-asc",
        "id-segments-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "id-first-segment-length-asc",
        "id-first-segment-length-desc",
        "id-last-segment-length-asc",
        "id-last-segment-length-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "category-length-asc",
        "category-length-desc",
        "version-length-asc",
        "version-length-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
  })
  .strict()
  // ⚠️ 逆転した範囲と、条件と除外の重なりは矛盾として弾く。
  .refine(
    (query) =>
      (query.minPorts === undefined ||
        query.maxPorts === undefined ||
        query.minPorts <= query.maxPorts) &&
      (query.minInputs === undefined ||
        query.maxInputs === undefined ||
        query.minInputs <= query.maxInputs) &&
      (query.minOutputs === undefined ||
        query.maxOutputs === undefined ||
        query.minOutputs <= query.maxOutputs) &&
      (query.minRequiredInputs === undefined ||
        query.maxRequiredInputs === undefined ||
        query.minRequiredInputs <= query.maxRequiredInputs) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minDescriptionLength === undefined ||
        query.maxDescriptionLength === undefined ||
        query.minDescriptionLength <= query.maxDescriptionLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minLongestPortNameLength === undefined ||
        query.maxLongestPortNameLength === undefined ||
        query.minLongestPortNameLength <=
          query.maxLongestPortNameLength) &&
      (query.minOptionalInputs === undefined ||
        query.maxOptionalInputs === undefined ||
        query.minOptionalInputs <= query.maxOptionalInputs) &&
      (query.minTextPorts === undefined ||
        query.maxTextPorts === undefined ||
        query.minTextPorts <= query.maxTextPorts) &&
      (query.minJsonPorts === undefined ||
        query.maxJsonPorts === undefined ||
        query.minJsonPorts <= query.maxJsonPorts) &&
      (query.minTotalPortNameLength === undefined ||
        query.maxTotalPortNameLength === undefined ||
        query.minTotalPortNameLength <= query.maxTotalPortNameLength) &&
      (query.minTotalPortDescriptionLength === undefined ||
        query.maxTotalPortDescriptionLength === undefined ||
        query.minTotalPortDescriptionLength <=
          query.maxTotalPortDescriptionLength) &&
      (query.minLongestPortDescriptionLength === undefined ||
        query.maxLongestPortDescriptionLength === undefined ||
        query.minLongestPortDescriptionLength <=
          query.maxLongestPortDescriptionLength),
    { message: "port count ranges must not be reversed" },
  )
  .refine(
    (query) =>
      !(
        (query.category &&
          query.excludeCategory &&
          query.category === query.excludeCategory) ||
        (query.portType &&
          query.excludePortType &&
          query.portType === query.excludePortType) ||
        (query.version &&
          query.excludeVersion &&
          query.version === query.excludeVersion) ||
        (query.inputPortType &&
          query.excludeInputPortType &&
          query.inputPortType === query.excludeInputPortType) ||
        (query.outputPortType &&
          query.excludeOutputPortType &&
          query.outputPortType === query.excludeOutputPortType) ||
        (query.hasRequiredInput === false &&
          (query.minRequiredInputs || 0) > 0) ||
        (query.hasRequiredInput === true && query.maxRequiredInputs === 0) ||
        (query.profile !== undefined &&
          query.profile === query.excludeProfile) ||
        (query.profile?.startsWith("required-") &&
          query.hasRequiredInput === false) ||
        (query.profile?.startsWith("optional-") &&
          query.hasRequiredInput === true) ||
        (query.profile?.endsWith("-json") &&
          (query.excludePortType === "json" || query.maxJsonPorts === 0)) ||
        (query.profile?.endsWith("-text") &&
          (query.portType === "json" || (query.minJsonPorts || 0) > 0)) ||
        moduleDetailConflicts(query) ||
        moduleExtendedConflicts(query) ||
        moduleFullConflicts(query) ||
        moduleCompleteConflicts(query) ||
        categoryVersionLengthConflicts(query) ||
        medianLengthConflicts(query) ||
        wordCountConflicts(query) ||
        idSegmentsConflicts(query) ||
        idSegmentLengthConflicts(query) ||
        shortestLengthConflicts(query) ||
        lengthSpreadConflicts(query) ||
        totalLongestLengthConflicts(query) ||
        (query.portType === "text" && query.maxTextPorts === 0) ||
        (query.portType === "json" && query.maxJsonPorts === 0) ||
        (query.excludePortType === "text" &&
          (query.minTextPorts || 0) > 0) ||
        (query.excludePortType === "json" &&
          (query.minJsonPorts || 0) > 0) ||
        (query.minOptionalInputs !== undefined &&
          query.maxInputs !== undefined &&
          query.minOptionalInputs > query.maxInputs) ||
        (query.shape !== undefined && query.shape === query.excludeShape) ||
        shapeConflicts(query) ||
        (query.maxPorts === 0 &&
          ((query.minTotalPortNameLength || 0) > 0 ||
            (query.minTotalPortDescriptionLength || 0) > 0 ||
            (query.minLongestPortDescriptionLength || 0) > 0)) ||
        (query.minLongestPortDescriptionLength !== undefined &&
          query.maxTotalPortDescriptionLength !== undefined &&
          query.minLongestPortDescriptionLength >
            query.maxTotalPortDescriptionLength) ||
        ("minLongestPortNameLength" in query &&
          typeof query.minLongestPortNameLength === "number" &&
          query.maxTotalPortNameLength !== undefined &&
          query.minLongestPortNameLength > query.maxTotalPortNameLength)
      ),
    { message: "filter and exclusion overlap" },
  );

// 🏪 マーケットプレイス一覧の絞り込み。q は空白区切りの複数語・
// "引用句"・-語の除外として解釈し、対象は match で選べる。
// tag / excludeTag は完全一致（複数指定はすべて含む／いずれかを含むと除く）。
export const marketplaceListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    category: moduleCategoryQuery.optional(),
    // 🚫 除外カテゴリ（このカテゴリを除く）。
    excludeCategory: moduleCategoryQuery.optional(),
    tag: recipeTagQuery.optional(),
    // 🚫 除外タグ（いずれかを含む項目を除く）。
    excludeTag: recipeTagQuery.optional(),
    // 📦 出所（同梱／外部）。
    source: z.enum(["bundled", "external"]).optional(),
    // ✅ レシピへ追加できる項目だけか、メタデータのみだけか。
    available: booleanQuery.optional(),
    // 🔎 キーワードの対象。省略時はすべて（作者・ライセンス等を含む）。
    match: z
      .enum(["all", "name", "description", "id", "category", "tag", "author"])
      .optional(),
    // ✍️ 作者の完全一致。
    author: z.string().trim().min(1).max(120).optional(),
    // 🚫 除外作者（この作者を除く）。
    excludeAuthor: z.string().trim().min(1).max(120).optional(),
    // 📜 ライセンスの完全一致と除外ライセンス。
    license: z.string().trim().min(1).max(64).optional(),
    excludeLicense: z.string().trim().min(1).max(64).optional(),
    // 🏷️ タグの有無。
    hasTags: booleanQuery.optional(),
    // 🏷️ 版の完全一致と除外版。
    version: z.string().trim().min(1).max(64).optional(),
    excludeVersion: z.string().trim().min(1).max(64).optional(),
    // 🚫 除外出所。
    excludeSource: z.enum(["bundled", "external"]).optional(),
    // 🔗 対応モジュールへの対応付けの有無。
    hasModuleId: booleanQuery.optional(),
    // 📌 必須入力ポートの有無。
    hasRequiredInput: booleanQuery.optional(),
    // 🔢 入力／出力・必須入力ポート数と名前／説明文字数の範囲。
    minInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxInputs: z.coerce.number().int().min(0).max(100).optional(),
    minOutputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOutputs: z.coerce.number().int().min(0).max(100).optional(),
    minRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    minNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    // 🔢 タグ数とポート総数の範囲。
    minTags: z.coerce.number().int().min(0).max(100).optional(),
    maxTags: z.coerce.number().int().min(0).max(100).optional(),
    minPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 複合区分（出所×追加可否）と除外。
    profile: z
      .enum([
        "bundled-available",
        "bundled-unavailable",
        "external-available",
        "external-unavailable",
      ])
      .optional(),
    excludeProfile: z
      .enum([
        "bundled-available",
        "bundled-unavailable",
        "external-available",
        "external-unavailable",
      ])
      .optional(),
    // 🔢 ID・作者・最長タグの文字数、任意入力・text／json ポート数の範囲。
    minIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    minAuthorLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxAuthorLength: z.coerce.number().int().min(0).max(10000).optional(),
    minLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    minOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    minTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    minJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
    shape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    excludeShape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
    minTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    minTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    minLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 詳細区分（出所×追加可否×タグの有無）とその除外。
    detailCategory: z
        .enum([
          "bundled-available-tagged",
          "bundled-available-untagged",
          "bundled-unavailable-tagged",
          "bundled-unavailable-untagged",
          "external-available-tagged",
          "external-available-untagged",
          "external-unavailable-tagged",
          "external-unavailable-untagged",
        ])
        .optional(),
    excludeDetailCategory: z
        .enum([
          "bundled-available-tagged",
          "bundled-available-untagged",
          "bundled-unavailable-tagged",
          "bundled-unavailable-untagged",
          "external-available-tagged",
          "external-available-untagged",
          "external-unavailable-tagged",
          "external-unavailable-untagged",
        ])
        .optional(),
    // 🔤 名前・説明・ID の合計／最長項目の文字数範囲（コードポイント数）。
    minTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 拡張区分（詳細区分×対応付けの有無）とその除外。
    extendedCategory: z
        .enum([
          "bundled-available-tagged-linked",
          "bundled-available-tagged-unlinked",
          "bundled-available-untagged-linked",
          "bundled-available-untagged-unlinked",
          "bundled-unavailable-tagged-linked",
          "bundled-unavailable-tagged-unlinked",
          "bundled-unavailable-untagged-linked",
          "bundled-unavailable-untagged-unlinked",
          "external-available-tagged-linked",
          "external-available-tagged-unlinked",
          "external-available-untagged-linked",
          "external-available-untagged-unlinked",
          "external-unavailable-tagged-linked",
          "external-unavailable-tagged-unlinked",
          "external-unavailable-untagged-linked",
          "external-unavailable-untagged-unlinked",
        ])
        .optional(),
    excludeExtendedCategory: z
        .enum([
          "bundled-available-tagged-linked",
          "bundled-available-tagged-unlinked",
          "bundled-available-untagged-linked",
          "bundled-available-untagged-unlinked",
          "bundled-unavailable-tagged-linked",
          "bundled-unavailable-tagged-unlinked",
          "bundled-unavailable-untagged-linked",
          "bundled-unavailable-untagged-unlinked",
          "external-available-tagged-linked",
          "external-available-tagged-unlinked",
          "external-available-untagged-linked",
          "external-available-untagged-unlinked",
          "external-unavailable-tagged-linked",
          "external-unavailable-tagged-unlinked",
          "external-unavailable-untagged-linked",
          "external-unavailable-untagged-unlinked",
        ])
        .optional(),
    // 🔢 IDの区分数（ドット区切り）とその除外。
    idSegments: z.coerce.number().int().min(1).max(10).optional(),
    excludeIdSegments: z.coerce.number().int().min(1).max(10).optional(),
    // 🔤 名前・説明・ID の最短項目の文字数範囲。
    minShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）とその除外。
    fullCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced",
          "bundled-available-tagged-linked-compact",
          "bundled-available-tagged-unlinked-spaced",
          "bundled-available-tagged-unlinked-compact",
          "bundled-available-untagged-linked-spaced",
          "bundled-available-untagged-linked-compact",
          "bundled-available-untagged-unlinked-spaced",
          "bundled-available-untagged-unlinked-compact",
          "bundled-unavailable-tagged-linked-spaced",
          "bundled-unavailable-tagged-linked-compact",
          "bundled-unavailable-tagged-unlinked-spaced",
          "bundled-unavailable-tagged-unlinked-compact",
          "bundled-unavailable-untagged-linked-spaced",
          "bundled-unavailable-untagged-linked-compact",
          "bundled-unavailable-untagged-unlinked-spaced",
          "bundled-unavailable-untagged-unlinked-compact",
          "external-available-tagged-linked-spaced",
          "external-available-tagged-linked-compact",
          "external-available-tagged-unlinked-spaced",
          "external-available-tagged-unlinked-compact",
          "external-available-untagged-linked-spaced",
          "external-available-untagged-linked-compact",
          "external-available-untagged-unlinked-spaced",
          "external-available-untagged-unlinked-compact",
          "external-unavailable-tagged-linked-spaced",
          "external-unavailable-tagged-linked-compact",
          "external-unavailable-tagged-unlinked-spaced",
          "external-unavailable-tagged-unlinked-compact",
          "external-unavailable-untagged-linked-spaced",
          "external-unavailable-untagged-linked-compact",
          "external-unavailable-untagged-unlinked-spaced",
          "external-unavailable-untagged-unlinked-compact",
        ])
        .optional(),
    // 🚫 除外全区分。
    excludeFullCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced",
          "bundled-available-tagged-linked-compact",
          "bundled-available-tagged-unlinked-spaced",
          "bundled-available-tagged-unlinked-compact",
          "bundled-available-untagged-linked-spaced",
          "bundled-available-untagged-linked-compact",
          "bundled-available-untagged-unlinked-spaced",
          "bundled-available-untagged-unlinked-compact",
          "bundled-unavailable-tagged-linked-spaced",
          "bundled-unavailable-tagged-linked-compact",
          "bundled-unavailable-tagged-unlinked-spaced",
          "bundled-unavailable-tagged-unlinked-compact",
          "bundled-unavailable-untagged-linked-spaced",
          "bundled-unavailable-untagged-linked-compact",
          "bundled-unavailable-untagged-unlinked-spaced",
          "bundled-unavailable-untagged-unlinked-compact",
          "external-available-tagged-linked-spaced",
          "external-available-tagged-linked-compact",
          "external-available-tagged-unlinked-spaced",
          "external-available-tagged-unlinked-compact",
          "external-available-untagged-linked-spaced",
          "external-available-untagged-linked-compact",
          "external-available-untagged-unlinked-spaced",
          "external-available-untagged-unlinked-compact",
          "external-unavailable-tagged-linked-spaced",
          "external-unavailable-tagged-linked-compact",
          "external-unavailable-tagged-unlinked-spaced",
          "external-unavailable-tagged-unlinked-compact",
          "external-unavailable-untagged-linked-spaced",
          "external-unavailable-untagged-linked-compact",
          "external-unavailable-untagged-unlinked-spaced",
          "external-unavailable-untagged-unlinked-compact",
        ])
        .optional(),
    // 🔢 IDの最初／最後の区分の文字数とその除外（日時記録が無い代替）。
    idFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    idLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 完全区分（全区分×説明の空白の有無）とその除外。
    completeCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced-description-spaced",
          "bundled-available-tagged-linked-spaced-description-compact",
          "bundled-available-tagged-linked-compact-description-spaced",
          "bundled-available-tagged-linked-compact-description-compact",
          "bundled-available-tagged-unlinked-spaced-description-spaced",
          "bundled-available-tagged-unlinked-spaced-description-compact",
          "bundled-available-tagged-unlinked-compact-description-spaced",
          "bundled-available-tagged-unlinked-compact-description-compact",
          "bundled-available-untagged-linked-spaced-description-spaced",
          "bundled-available-untagged-linked-spaced-description-compact",
          "bundled-available-untagged-linked-compact-description-spaced",
          "bundled-available-untagged-linked-compact-description-compact",
          "bundled-available-untagged-unlinked-spaced-description-spaced",
          "bundled-available-untagged-unlinked-spaced-description-compact",
          "bundled-available-untagged-unlinked-compact-description-spaced",
          "bundled-available-untagged-unlinked-compact-description-compact",
          "bundled-unavailable-tagged-linked-spaced-description-spaced",
          "bundled-unavailable-tagged-linked-spaced-description-compact",
          "bundled-unavailable-tagged-linked-compact-description-spaced",
          "bundled-unavailable-tagged-linked-compact-description-compact",
          "bundled-unavailable-tagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-tagged-unlinked-spaced-description-compact",
          "bundled-unavailable-tagged-unlinked-compact-description-spaced",
          "bundled-unavailable-tagged-unlinked-compact-description-compact",
          "bundled-unavailable-untagged-linked-spaced-description-spaced",
          "bundled-unavailable-untagged-linked-spaced-description-compact",
          "bundled-unavailable-untagged-linked-compact-description-spaced",
          "bundled-unavailable-untagged-linked-compact-description-compact",
          "bundled-unavailable-untagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-untagged-unlinked-spaced-description-compact",
          "bundled-unavailable-untagged-unlinked-compact-description-spaced",
          "bundled-unavailable-untagged-unlinked-compact-description-compact",
          "external-available-tagged-linked-spaced-description-spaced",
          "external-available-tagged-linked-spaced-description-compact",
          "external-available-tagged-linked-compact-description-spaced",
          "external-available-tagged-linked-compact-description-compact",
          "external-available-tagged-unlinked-spaced-description-spaced",
          "external-available-tagged-unlinked-spaced-description-compact",
          "external-available-tagged-unlinked-compact-description-spaced",
          "external-available-tagged-unlinked-compact-description-compact",
          "external-available-untagged-linked-spaced-description-spaced",
          "external-available-untagged-linked-spaced-description-compact",
          "external-available-untagged-linked-compact-description-spaced",
          "external-available-untagged-linked-compact-description-compact",
          "external-available-untagged-unlinked-spaced-description-spaced",
          "external-available-untagged-unlinked-spaced-description-compact",
          "external-available-untagged-unlinked-compact-description-spaced",
          "external-available-untagged-unlinked-compact-description-compact",
          "external-unavailable-tagged-linked-spaced-description-spaced",
          "external-unavailable-tagged-linked-spaced-description-compact",
          "external-unavailable-tagged-linked-compact-description-spaced",
          "external-unavailable-tagged-linked-compact-description-compact",
          "external-unavailable-tagged-unlinked-spaced-description-spaced",
          "external-unavailable-tagged-unlinked-spaced-description-compact",
          "external-unavailable-tagged-unlinked-compact-description-spaced",
          "external-unavailable-tagged-unlinked-compact-description-compact",
          "external-unavailable-untagged-linked-spaced-description-spaced",
          "external-unavailable-untagged-linked-spaced-description-compact",
          "external-unavailable-untagged-linked-compact-description-spaced",
          "external-unavailable-untagged-linked-compact-description-compact",
          "external-unavailable-untagged-unlinked-spaced-description-spaced",
          "external-unavailable-untagged-unlinked-spaced-description-compact",
          "external-unavailable-untagged-unlinked-compact-description-spaced",
          "external-unavailable-untagged-unlinked-compact-description-compact",
        ])
        .optional(),
    // 🚫 除外完全区分。
    excludeCompleteCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced-description-spaced",
          "bundled-available-tagged-linked-spaced-description-compact",
          "bundled-available-tagged-linked-compact-description-spaced",
          "bundled-available-tagged-linked-compact-description-compact",
          "bundled-available-tagged-unlinked-spaced-description-spaced",
          "bundled-available-tagged-unlinked-spaced-description-compact",
          "bundled-available-tagged-unlinked-compact-description-spaced",
          "bundled-available-tagged-unlinked-compact-description-compact",
          "bundled-available-untagged-linked-spaced-description-spaced",
          "bundled-available-untagged-linked-spaced-description-compact",
          "bundled-available-untagged-linked-compact-description-spaced",
          "bundled-available-untagged-linked-compact-description-compact",
          "bundled-available-untagged-unlinked-spaced-description-spaced",
          "bundled-available-untagged-unlinked-spaced-description-compact",
          "bundled-available-untagged-unlinked-compact-description-spaced",
          "bundled-available-untagged-unlinked-compact-description-compact",
          "bundled-unavailable-tagged-linked-spaced-description-spaced",
          "bundled-unavailable-tagged-linked-spaced-description-compact",
          "bundled-unavailable-tagged-linked-compact-description-spaced",
          "bundled-unavailable-tagged-linked-compact-description-compact",
          "bundled-unavailable-tagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-tagged-unlinked-spaced-description-compact",
          "bundled-unavailable-tagged-unlinked-compact-description-spaced",
          "bundled-unavailable-tagged-unlinked-compact-description-compact",
          "bundled-unavailable-untagged-linked-spaced-description-spaced",
          "bundled-unavailable-untagged-linked-spaced-description-compact",
          "bundled-unavailable-untagged-linked-compact-description-spaced",
          "bundled-unavailable-untagged-linked-compact-description-compact",
          "bundled-unavailable-untagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-untagged-unlinked-spaced-description-compact",
          "bundled-unavailable-untagged-unlinked-compact-description-spaced",
          "bundled-unavailable-untagged-unlinked-compact-description-compact",
          "external-available-tagged-linked-spaced-description-spaced",
          "external-available-tagged-linked-spaced-description-compact",
          "external-available-tagged-linked-compact-description-spaced",
          "external-available-tagged-linked-compact-description-compact",
          "external-available-tagged-unlinked-spaced-description-spaced",
          "external-available-tagged-unlinked-spaced-description-compact",
          "external-available-tagged-unlinked-compact-description-spaced",
          "external-available-tagged-unlinked-compact-description-compact",
          "external-available-untagged-linked-spaced-description-spaced",
          "external-available-untagged-linked-spaced-description-compact",
          "external-available-untagged-linked-compact-description-spaced",
          "external-available-untagged-linked-compact-description-compact",
          "external-available-untagged-unlinked-spaced-description-spaced",
          "external-available-untagged-unlinked-spaced-description-compact",
          "external-available-untagged-unlinked-compact-description-spaced",
          "external-available-untagged-unlinked-compact-description-compact",
          "external-unavailable-tagged-linked-spaced-description-spaced",
          "external-unavailable-tagged-linked-spaced-description-compact",
          "external-unavailable-tagged-linked-compact-description-spaced",
          "external-unavailable-tagged-linked-compact-description-compact",
          "external-unavailable-tagged-unlinked-spaced-description-spaced",
          "external-unavailable-tagged-unlinked-spaced-description-compact",
          "external-unavailable-tagged-unlinked-compact-description-spaced",
          "external-unavailable-tagged-unlinked-compact-description-compact",
          "external-unavailable-untagged-linked-spaced-description-spaced",
          "external-unavailable-untagged-linked-spaced-description-compact",
          "external-unavailable-untagged-linked-compact-description-spaced",
          "external-unavailable-untagged-linked-compact-description-compact",
          "external-unavailable-untagged-unlinked-spaced-description-spaced",
          "external-unavailable-untagged-unlinked-spaced-description-compact",
          "external-unavailable-untagged-unlinked-compact-description-spaced",
          "external-unavailable-untagged-unlinked-compact-description-compact",
        ])
        .optional(),
    // 🔢 カテゴリ・版の文字数とその除外（日時記録が無い代替）。
    categoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeCategoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    versionLength: z.coerce.number().int().min(0).max(10000).optional(),
    excludeVersionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明・ID の中央値項目の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明の単語数の範囲。
    minNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    sort: z
      .enum([
        "catalog",
        "relevance",
        "name-asc",
        "name-desc",
        "category",
        "id-asc",
        "id-desc",
        "author-asc",
        "author-desc",
        "tags-asc",
        "tags-desc",
        "ports-asc",
        "ports-desc",
        "category-desc",
        "license-asc",
        "license-desc",
        "version-asc",
        "version-desc",
        "inputs-asc",
        "inputs-desc",
        "outputs-asc",
        "outputs-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "required-inputs-asc",
        "required-inputs-desc",
        "available-first",
        "unavailable-first",
        "bundled-first",
        "external-first",
        "linked-first",
        "unlinked-first",
        "profile",
        "profile-desc",
        "id-length-asc",
        "id-length-desc",
        "author-length-asc",
        "author-length-desc",
        "longest-tag-asc",
        "longest-tag-desc",
        "optional-inputs-asc",
        "optional-inputs-desc",
        "text-ports-asc",
        "text-ports-desc",
        "json-ports-asc",
        "json-ports-desc",
        "shape",
        "shape-desc",
        "total-port-name-asc",
        "total-port-name-desc",
        "total-port-description-asc",
        "total-port-description-desc",
        "longest-port-description-asc",
        "longest-port-description-desc",
        "detail-category",
        "detail-category-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "id-segments-asc",
        "id-segments-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "id-first-segment-length-asc",
        "id-first-segment-length-desc",
        "id-last-segment-length-asc",
        "id-last-segment-length-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "category-length-asc",
        "category-length-desc",
        "version-length-asc",
        "version-length-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
  })
  .strict()
  // ⚠️ 逆転した範囲と、条件と除外の重なりは矛盾として弾く。
  .refine(
    (query) =>
      (query.minTags === undefined ||
        query.maxTags === undefined ||
        query.minTags <= query.maxTags) &&
      (query.minPorts === undefined ||
        query.maxPorts === undefined ||
        query.minPorts <= query.maxPorts) &&
      (query.minInputs === undefined ||
        query.maxInputs === undefined ||
        query.minInputs <= query.maxInputs) &&
      (query.minOutputs === undefined ||
        query.maxOutputs === undefined ||
        query.minOutputs <= query.maxOutputs) &&
      (query.minRequiredInputs === undefined ||
        query.maxRequiredInputs === undefined ||
        query.minRequiredInputs <= query.maxRequiredInputs) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minDescriptionLength === undefined ||
        query.maxDescriptionLength === undefined ||
        query.minDescriptionLength <= query.maxDescriptionLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minAuthorLength === undefined ||
        query.maxAuthorLength === undefined ||
        query.minAuthorLength <= query.maxAuthorLength) &&
      (query.minLongestTagLength === undefined ||
        query.maxLongestTagLength === undefined ||
        query.minLongestTagLength <= query.maxLongestTagLength) &&
      (query.minOptionalInputs === undefined ||
        query.maxOptionalInputs === undefined ||
        query.minOptionalInputs <= query.maxOptionalInputs) &&
      (query.minTextPorts === undefined ||
        query.maxTextPorts === undefined ||
        query.minTextPorts <= query.maxTextPorts) &&
      (query.minJsonPorts === undefined ||
        query.maxJsonPorts === undefined ||
        query.minJsonPorts <= query.maxJsonPorts) &&
      (query.minTotalPortNameLength === undefined ||
        query.maxTotalPortNameLength === undefined ||
        query.minTotalPortNameLength <= query.maxTotalPortNameLength) &&
      (query.minTotalPortDescriptionLength === undefined ||
        query.maxTotalPortDescriptionLength === undefined ||
        query.minTotalPortDescriptionLength <=
          query.maxTotalPortDescriptionLength) &&
      (query.minLongestPortDescriptionLength === undefined ||
        query.maxLongestPortDescriptionLength === undefined ||
        query.minLongestPortDescriptionLength <=
          query.maxLongestPortDescriptionLength),
    { message: "count ranges must not be reversed" },
  )
  .refine(
    (query) =>
      !(
        (query.category &&
          query.excludeCategory &&
          query.category === query.excludeCategory) ||
        (query.author &&
          query.excludeAuthor &&
          query.author === query.excludeAuthor) ||
        (query.license &&
          query.excludeLicense &&
          query.license === query.excludeLicense) ||
        (query.tag || []).some((tag) =>
          (query.excludeTag || []).some(
            (excluded) => excluded.toLowerCase() === tag.toLowerCase(),
          ),
        ) ||
        (query.hasTags === false &&
          ((query.tag || []).length > 0 || (query.minTags || 0) > 0)) ||
        (query.hasTags === true && query.maxTags === 0) ||
        (query.version &&
          query.excludeVersion &&
          query.version === query.excludeVersion) ||
        (query.source &&
          query.excludeSource &&
          query.source === query.excludeSource) ||
        (query.hasRequiredInput === false &&
          (query.minRequiredInputs || 0) > 0) ||
        (query.hasRequiredInput === true && query.maxRequiredInputs === 0) ||
        (query.profile !== undefined &&
          query.profile === query.excludeProfile) ||
        (query.profile?.startsWith("bundled-") &&
          (query.source === "external" ||
            query.excludeSource === "bundled")) ||
        (query.profile?.startsWith("external-") &&
          (query.source === "bundled" ||
            query.excludeSource === "external")) ||
        (query.profile?.endsWith("-available") &&
          !query.profile.endsWith("-unavailable") &&
          query.available === false) ||
        (query.profile?.endsWith("-unavailable") &&
          query.available === true) ||
        marketplaceDetailConflicts(query) ||
        marketplaceExtendedConflicts(query) ||
        marketplaceFullConflicts(query) ||
        marketplaceCompleteConflicts(query) ||
        categoryVersionLengthConflicts(query) ||
        medianLengthConflicts(query) ||
        wordCountConflicts(query) ||
        idSegmentsConflicts(query) ||
        idSegmentLengthConflicts(query) ||
        shortestLengthConflicts(query) ||
        lengthSpreadConflicts(query) ||
        totalLongestLengthConflicts(query) ||
        (query.hasTags === false &&
          (query.minLongestTagLength || 0) > 0) ||
        (query.hasTags === true && query.maxLongestTagLength === 0) ||
        (query.minOptionalInputs !== undefined &&
          query.maxInputs !== undefined &&
          query.minOptionalInputs > query.maxInputs) ||
        (query.shape !== undefined && query.shape === query.excludeShape) ||
        shapeConflicts(query) ||
        (query.maxPorts === 0 &&
          ((query.minTotalPortNameLength || 0) > 0 ||
            (query.minTotalPortDescriptionLength || 0) > 0 ||
            (query.minLongestPortDescriptionLength || 0) > 0)) ||
        (query.minLongestPortDescriptionLength !== undefined &&
          query.maxTotalPortDescriptionLength !== undefined &&
          query.minLongestPortDescriptionLength >
            query.maxTotalPortDescriptionLength) ||
        ("minLongestPortNameLength" in query &&
          typeof query.minLongestPortNameLength === "number" &&
          query.maxTotalPortNameLength !== undefined &&
          query.minLongestPortNameLength > query.maxTotalPortNameLength)
      ),
    { message: "filter and exclusion overlap" },
  );
