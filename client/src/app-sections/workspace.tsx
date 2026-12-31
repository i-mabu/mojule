// 🖥️ 画面パネル（ヒーロー・レシピ作成）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeModuleListFilterCount,
  emptyModuleListFilters,
  moduleListFilterError,
} from "../module-list";
import type { AppView } from "../app-view";

export function WorkspaceSection({ view }: { view: AppView }) {
  const {
    addModule,
    branchValue,
    branchWhenFalse,
    branchWhenTrue,
    context,
    discardDraft,
    draftStatus,
    draftStatusText,
    editorHistory,
    error,
    fetchUrl,
    job,
    loading,
    message,
    moduleCategories,
    moduleCounts,
    moduleFilters,
    moduleTotal,
    moduleTotalAll,
    moduleVersions,
    moveNode,
    nodes,
    recipeName,
    recipeTags,
    recipeTimeoutSeconds,
    redoRecipeEdit,
    removeNode,
    resetRecipe,
    result,
    saveRecipe,
    setMessage,
    setModuleFilters,
    startAsyncJob,
    submit,
    t,
    undoRecipeEdit,
    updateEditorField,
    updateModuleFilters,
    visibleCatalog,
  } = view;
  return (
    <>
      <section className="hero" aria-labelledby="page-title">
      <div>
        <p className="eyebrow">MODULE AGENT</p>
        <h1 id="page-title">
          {t("AIを、")}
          <em>{t("組み合わせる")}</em>
          <br />
          {t("システムへ。")}
        </h1>
        <p className="lead">
          {t("知識・機能・推論を小さなモジュールとして扱い、目的に合わせてレシピを組み替える独立型エージェントです。")}
        </p>
      </div>
      <div className="recipe" aria-labelledby="live-recipe-title">
        <h2 id="live-recipe-title">LIVE RECIPE</h2>
        <ol className="flow">
          {nodes.length === 0 ? (
            <li className="flow-empty">{t("モジュールを追加してください")}</li>
          ) : (
            nodes.map((node, index) => (
              <li className="node" key={node.id}>
                <b>{node.moduleId}</b>
                {index < nodes.length - 1 && <i aria-hidden="true">→</i>}
              </li>
            ))
          )}
        </ol>
        <p>
          {t("レジストリの「追加」ボタンから、実行順にモジュールを組み合わせられます。")}
        </p>
      </div>
      </section>
      <section className="workspace" aria-label={t("レシピ作成")}>
        <aside aria-labelledby="module-registry-title">
        <div className="section-title">
          <h2 id="module-registry-title">MODULE REGISTRY</h2>
          <b>{visibleCatalog.length} modules</b>
        </div>
        <div className="history-tools">
          <input
            type="search"
            autoComplete="off"
            aria-label={t("モジュール検索")}
            placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
            value={moduleFilters.query}
            onChange={(event) =>
              updateModuleFilters({ query: event.target.value })
            }
          />
          <select
            aria-label={t("モジュール検索の対象")}
            value={moduleFilters.match}
            onChange={(event) =>
              updateModuleFilters({ match: event.target.value })
            }
          >
            <option value="all">{t("検索対象すべて")}</option>
            <option value="name">{t("名前だけ")}</option>
            <option value="description">{t("説明だけ")}</option>
            <option value="id">{t("IDだけ")}</option>
            <option value="category">{t("カテゴリだけ")}</option>
            <option value="port">{t("ポートだけ")}</option>
          </select>
          <select
            aria-label={t("カテゴリで絞り込み")}
            value={moduleFilters.category}
            onChange={(event) =>
              updateModuleFilters({ category: event.target.value })
            }
          >
            <option value="">{t("カテゴリすべて")}</option>
            {moduleCategories.map((entry) => (
              <option key={entry.category} value={entry.category}>
                {t(entry.category)}（{entry.count}）
              </option>
            ))}
          </select>
          <select
            aria-label={t("除外カテゴリで絞り込み")}
            value={moduleFilters.excludeCategory}
            onChange={(event) =>
              updateModuleFilters({ excludeCategory: event.target.value })
            }
          >
            <option value="">{t("除外カテゴリなし")}</option>
            {moduleCategories.map((entry) => (
              <option key={entry.category} value={entry.category}>
                {t(entry.category)}（{entry.count}）
              </option>
            ))}
          </select>
          <select
            aria-label={t("ポート型で絞り込み")}
            value={moduleFilters.portType}
            onChange={(event) =>
              updateModuleFilters({ portType: event.target.value })
            }
          >
            <option value="">{t("ポート型すべて")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.portTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.portTypes.json}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("除外ポート型で絞り込み")}
            value={moduleFilters.excludePortType}
            onChange={(event) =>
              updateModuleFilters({ excludePortType: event.target.value })
            }
          >
            <option value="">{t("除外ポート型なし")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.portTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.portTypes.json}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("必須入力ポートの有無")}
            value={moduleFilters.hasRequiredInput}
            onChange={(event) =>
              updateModuleFilters({ hasRequiredInput: event.target.value })
            }
          >
            <option value="">{t("必須入力の有無すべて")}</option>
            <option value="true">
              {t("必須入力あり")}
              {moduleCounts ? `（${moduleCounts.requiredInput.with}）` : ""}
            </option>
            <option value="false">
              {t("必須入力なし")}
              {moduleCounts
                ? `（${moduleCounts.requiredInput.without}）`
                : ""}
            </option>
          </select>
          <select
            aria-label={t("版で絞り込み")}
            value={moduleFilters.version}
            onChange={(event) =>
              updateModuleFilters({ version: event.target.value })
            }
          >
            <option value="">{t("版すべて")}</option>
            {moduleVersions.map((entry) => (
              <option key={entry.version} value={entry.version}>
                {entry.version}（{entry.count}）
              </option>
            ))}
          </select>
          <select
            aria-label={t("除外版で絞り込み")}
            value={moduleFilters.excludeVersion}
            onChange={(event) =>
              updateModuleFilters({ excludeVersion: event.target.value })
            }
          >
            <option value="">{t("除外版なし")}</option>
            {moduleVersions.map((entry) => (
              <option key={entry.version} value={entry.version}>
                {entry.version}（{entry.count}）
              </option>
            ))}
          </select>
          <select
            aria-label={t("入力ポート型で絞り込み")}
            value={moduleFilters.inputPortType}
            onChange={(event) =>
              updateModuleFilters({ inputPortType: event.target.value })
            }
          >
            <option value="">{t("入力ポート型すべて")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.inputPortTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.inputPortTypes.json}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("除外入力ポート型で絞り込み")}
            value={moduleFilters.excludeInputPortType}
            onChange={(event) =>
              updateModuleFilters({ excludeInputPortType: event.target.value })
            }
          >
            <option value="">{t("除外入力ポート型なし")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.inputPortTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.inputPortTypes.json}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("出力ポート型で絞り込み")}
            value={moduleFilters.outputPortType}
            onChange={(event) =>
              updateModuleFilters({ outputPortType: event.target.value })
            }
          >
            <option value="">{t("出力ポート型すべて")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.outputPortTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.outputPortTypes.json}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("除外出力ポート型で絞り込み")}
            value={moduleFilters.excludeOutputPortType}
            onChange={(event) =>
              updateModuleFilters({ excludeOutputPortType: event.target.value })
            }
          >
            <option value="">{t("除外出力ポート型なし")}</option>
            <option value="text">
              text{moduleCounts ? `（${moduleCounts.outputPortTypes.text}）` : ""}
            </option>
            <option value="json">
              json{moduleCounts ? `（${moduleCounts.outputPortTypes.json}）` : ""}
            </option>
          </select>
          <input
            aria-label={t("モジュールの最小必須入力数")}
            placeholder={t("必須入力数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minRequiredInputs}
            onChange={(event) =>
              updateModuleFilters({ minRequiredInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大必須入力数")}
            placeholder={t("必須入力数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxRequiredInputs}
            onChange={(event) =>
              updateModuleFilters({ maxRequiredInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの名前の最小文字数")}
            placeholder={t("名前文字数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minNameLength}
            onChange={(event) =>
              updateModuleFilters({ minNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの名前の最大文字数")}
            placeholder={t("名前文字数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxNameLength}
            onChange={(event) =>
              updateModuleFilters({ maxNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの説明の最小文字数")}
            placeholder={t("説明文字数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ minDescriptionLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの説明の最大文字数")}
            placeholder={t("説明文字数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ maxDescriptionLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小ポート数")}
            placeholder={t("ポート数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minPorts}
            onChange={(event) =>
              updateModuleFilters({ minPorts: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大ポート数")}
            placeholder={t("ポート数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxPorts}
            onChange={(event) =>
              updateModuleFilters({ maxPorts: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小入力ポート数")}
            placeholder={t("入力ポート数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minInputs}
            onChange={(event) =>
              updateModuleFilters({ minInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大入力ポート数")}
            placeholder={t("入力ポート数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxInputs}
            onChange={(event) =>
              updateModuleFilters({ maxInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小出力ポート数")}
            placeholder={t("出力ポート数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minOutputs}
            onChange={(event) =>
              updateModuleFilters({ minOutputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大出力ポート数")}
            placeholder={t("出力ポート数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxOutputs}
            onChange={(event) =>
              updateModuleFilters({ maxOutputs: event.target.value })
            }
          />
          <select
            aria-label={t("モジュールの複合区分で絞り込み")}
            value={moduleFilters.profile}
            onChange={(event) =>
              updateModuleFilters({ profile: event.target.value })
            }
          >
            <option value="">{t("モジュール複合区分すべて")}</option>
            <option value="required-json">
              {t("必須入力あり・JSONポートあり")}
              {moduleCounts ? `（${moduleCounts.profiles.requiredJson}）` : ""}
            </option>
            <option value="required-text">
              {t("必須入力あり・JSONポートなし")}
              {moduleCounts ? `（${moduleCounts.profiles.requiredText}）` : ""}
            </option>
            <option value="optional-json">
              {t("必須入力なし・JSONポートあり")}
              {moduleCounts ? `（${moduleCounts.profiles.optionalJson}）` : ""}
            </option>
            <option value="optional-text">
              {t("必須入力なし・JSONポートなし")}
              {moduleCounts ? `（${moduleCounts.profiles.optionalText}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールの除外複合区分で絞り込み")}
            value={moduleFilters.excludeProfile}
            onChange={(event) =>
              updateModuleFilters({ excludeProfile: event.target.value })
            }
          >
            <option value="">{t("モジュール除外複合区分なし")}</option>
            <option value="required-json">
              {t("必須入力あり・JSONポートあり")}
              {moduleCounts ? `（${moduleCounts.profiles.requiredJson}）` : ""}
            </option>
            <option value="required-text">
              {t("必須入力あり・JSONポートなし")}
              {moduleCounts ? `（${moduleCounts.profiles.requiredText}）` : ""}
            </option>
            <option value="optional-json">
              {t("必須入力なし・JSONポートあり")}
              {moduleCounts ? `（${moduleCounts.profiles.optionalJson}）` : ""}
            </option>
            <option value="optional-text">
              {t("必須入力なし・JSONポートなし")}
              {moduleCounts ? `（${moduleCounts.profiles.optionalText}）` : ""}
            </option>
          </select>
          <input
            aria-label={t("モジュールのIDの最小文字数")}
            placeholder={t("ID文字数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minIdLength}
            onChange={(event) =>
              updateModuleFilters({ minIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールのIDの最大文字数")}
            placeholder={t("ID文字数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxIdLength}
            onChange={(event) =>
              updateModuleFilters({ maxIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最長ポート名の最小文字数")}
            placeholder={t("最長ポート名 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minLongestPortNameLength}
            onChange={(event) =>
              updateModuleFilters({ minLongestPortNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最長ポート名の最大文字数")}
            placeholder={t("最長ポート名 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxLongestPortNameLength}
            onChange={(event) =>
              updateModuleFilters({ maxLongestPortNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小任意入力数")}
            placeholder={t("任意入力数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minOptionalInputs}
            onChange={(event) =>
              updateModuleFilters({ minOptionalInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大任意入力数")}
            placeholder={t("任意入力数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxOptionalInputs}
            onChange={(event) =>
              updateModuleFilters({ maxOptionalInputs: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小textポート数")}
            placeholder={t("textポート数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minTextPorts}
            onChange={(event) =>
              updateModuleFilters({ minTextPorts: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大textポート数")}
            placeholder={t("textポート数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxTextPorts}
            onChange={(event) =>
              updateModuleFilters({ maxTextPorts: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小jsonポート数")}
            placeholder={t("jsonポート数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.minJsonPorts}
            onChange={(event) =>
              updateModuleFilters({ minJsonPorts: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大jsonポート数")}
            placeholder={t("jsonポート数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100"
            value={moduleFilters.maxJsonPorts}
            onChange={(event) =>
              updateModuleFilters({ maxJsonPorts: event.target.value })
            }
          />
          <select
            aria-label={t("モジュールの入出力の形区分で絞り込み")}
            value={moduleFilters.shape}
            onChange={(event) =>
              updateModuleFilters({ shape: event.target.value })
            }
          >
            <option value="">{t("モジュール入出力の形区分すべて")}</option>
            <option value="multi-multi">
              {t("入力複数・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.multiMulti}）` : ""}
            </option>
            <option value="multi-single">
              {t("入力複数・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.multiSingle}）` : ""}
            </option>
            <option value="multi-none">
              {t("入力複数・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.multiNone}）` : ""}
            </option>
            <option value="single-multi">
              {t("入力単一・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.singleMulti}）` : ""}
            </option>
            <option value="single-single">
              {t("入力単一・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.singleSingle}）` : ""}
            </option>
            <option value="single-none">
              {t("入力単一・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.singleNone}）` : ""}
            </option>
            <option value="none-multi">
              {t("入力なし・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.noneMulti}）` : ""}
            </option>
            <option value="none-single">
              {t("入力なし・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.noneSingle}）` : ""}
            </option>
            <option value="none-none">
              {t("入力なし・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.noneNone}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールの除外入出力の形区分で絞り込み")}
            value={moduleFilters.excludeShape}
            onChange={(event) =>
              updateModuleFilters({ excludeShape: event.target.value })
            }
          >
            <option value="">{t("モジュール除外入出力の形区分なし")}</option>
            <option value="multi-multi">
              {t("入力複数・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.multiMulti}）` : ""}
            </option>
            <option value="multi-single">
              {t("入力複数・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.multiSingle}）` : ""}
            </option>
            <option value="multi-none">
              {t("入力複数・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.multiNone}）` : ""}
            </option>
            <option value="single-multi">
              {t("入力単一・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.singleMulti}）` : ""}
            </option>
            <option value="single-single">
              {t("入力単一・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.singleSingle}）` : ""}
            </option>
            <option value="single-none">
              {t("入力単一・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.singleNone}）` : ""}
            </option>
            <option value="none-multi">
              {t("入力なし・出力複数")}
              {moduleCounts ? `（${moduleCounts.shapes.noneMulti}）` : ""}
            </option>
            <option value="none-single">
              {t("入力なし・出力単一")}
              {moduleCounts ? `（${moduleCounts.shapes.noneSingle}）` : ""}
            </option>
            <option value="none-none">
              {t("入力なし・出力なし")}
              {moduleCounts ? `（${moduleCounts.shapes.noneNone}）` : ""}
            </option>
          </select>
          <input
            aria-label={t("モジュールのポート名合計の最小文字数")}
            placeholder={t("ポート名合計 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100000"
            value={moduleFilters.minTotalPortNameLength}
            onChange={(event) =>
              updateModuleFilters({ minTotalPortNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールのポート名合計の最大文字数")}
            placeholder={t("ポート名合計 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100000"
            value={moduleFilters.maxTotalPortNameLength}
            onChange={(event) =>
              updateModuleFilters({ maxTotalPortNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールのポート説明合計の最小文字数")}
            placeholder={t("ポート説明合計 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100000"
            value={moduleFilters.minTotalPortDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ minTotalPortDescriptionLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールのポート説明合計の最大文字数")}
            placeholder={t("ポート説明合計 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="100000"
            value={moduleFilters.maxTotalPortDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ maxTotalPortDescriptionLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最長ポート説明の最小文字数")}
            placeholder={t("最長ポート説明 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minLongestPortDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ minLongestPortDescriptionLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最長ポート説明の最大文字数")}
            placeholder={t("最長ポート説明 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxLongestPortDescriptionLength}
            onChange={(event) =>
              updateModuleFilters({ maxLongestPortDescriptionLength: event.target.value })
            }
          />
          <select
            aria-label={t("モジュールの詳細区分で絞り込み")}
            value={moduleFilters.detailCategory}
            onChange={(event) =>
              updateModuleFilters({ detailCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール詳細区分すべて")}</option>
            <option value="required-json-text">
              {t("必須入力あり・JSONあり・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonText}）` : ""}
            </option>
            <option value="required-json-notext">
              {t("必須入力あり・JSONあり・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonNoText}）` : ""}
            </option>
            <option value="required-nojson-text">
              {t("必須入力あり・JSONなし・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonText}）` : ""}
            </option>
            <option value="required-nojson-notext">
              {t("必須入力あり・JSONなし・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonNoText}）` : ""}
            </option>
            <option value="optional-json-text">
              {t("必須入力なし・JSONあり・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonText}）` : ""}
            </option>
            <option value="optional-json-notext">
              {t("必須入力なし・JSONあり・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonNoText}）` : ""}
            </option>
            <option value="optional-nojson-text">
              {t("必須入力なし・JSONなし・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonText}）` : ""}
            </option>
            <option value="optional-nojson-notext">
              {t("必須入力なし・JSONなし・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonNoText}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールの除外詳細区分で絞り込み")}
            value={moduleFilters.excludeDetailCategory}
            onChange={(event) =>
              updateModuleFilters({ excludeDetailCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール除外詳細区分なし")}</option>
            <option value="required-json-text">
              {t("必須入力あり・JSONあり・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonText}）` : ""}
            </option>
            <option value="required-json-notext">
              {t("必須入力あり・JSONあり・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonNoText}）` : ""}
            </option>
            <option value="required-nojson-text">
              {t("必須入力あり・JSONなし・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonText}）` : ""}
            </option>
            <option value="required-nojson-notext">
              {t("必須入力あり・JSONなし・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonNoText}）` : ""}
            </option>
            <option value="optional-json-text">
              {t("必須入力なし・JSONあり・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonText}）` : ""}
            </option>
            <option value="optional-json-notext">
              {t("必須入力なし・JSONあり・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonNoText}）` : ""}
            </option>
            <option value="optional-nojson-text">
              {t("必須入力なし・JSONなし・textあり")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonText}）` : ""}
            </option>
            <option value="optional-nojson-notext">
              {t("必須入力なし・JSONなし・textなし")}
              {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonNoText}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールの拡張区分で絞り込み")}
            value={moduleFilters.extendedCategory}
            onChange={(event) =>
              updateModuleFilters({ extendedCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール拡張区分すべて")}</option>
            <option value="required-json-text-described">
              {t("必須入力あり・JSONあり・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-text-plain">
              {t("必須入力あり・JSONあり・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-notext-described">
              {t("必須入力あり・JSONあり・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-notext-plain">
              {t("必須入力あり・JSONあり・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-text-described">
              {t("必須入力あり・JSONなし・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-text-plain">
              {t("必須入力あり・JSONなし・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-notext-described">
              {t("必須入力あり・JSONなし・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-notext-plain">
              {t("必須入力あり・JSONなし・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-text-described">
              {t("必須入力なし・JSONあり・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-text-plain">
              {t("必須入力なし・JSONあり・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-notext-described">
              {t("必須入力なし・JSONあり・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-notext-plain">
              {t("必須入力なし・JSONあり・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-text-described">
              {t("必須入力なし・JSONなし・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-text-plain">
              {t("必須入力なし・JSONなし・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-notext-described">
              {t("必須入力なし・JSONなし・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-notext-plain">
              {t("必須入力なし・JSONなし・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-plain")?.count ?? 0}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールの除外拡張区分で絞り込み")}
            value={moduleFilters.excludeExtendedCategory}
            onChange={(event) =>
              updateModuleFilters({ excludeExtendedCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール除外拡張区分なし")}</option>
            <option value="required-json-text-described">
              {t("必須入力あり・JSONあり・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-text-plain">
              {t("必須入力あり・JSONあり・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-notext-described">
              {t("必須入力あり・JSONあり・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-json-notext-plain">
              {t("必須入力あり・JSONあり・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-text-described">
              {t("必須入力あり・JSONなし・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-text-plain">
              {t("必須入力あり・JSONなし・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-notext-described">
              {t("必須入力あり・JSONなし・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="required-nojson-notext-plain">
              {t("必須入力あり・JSONなし・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-text-described">
              {t("必須入力なし・JSONあり・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-text-plain">
              {t("必須入力なし・JSONあり・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-notext-described">
              {t("必須入力なし・JSONあり・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-json-notext-plain">
              {t("必須入力なし・JSONあり・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-text-described">
              {t("必須入力なし・JSONなし・textあり・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-text-plain">
              {t("必須入力なし・JSONなし・textあり・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-plain")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-notext-described">
              {t("必須入力なし・JSONなし・textなし・説明あり")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-described")?.count ?? 0}）` : ""}
            </option>
            <option value="optional-nojson-notext-plain">
              {t("必須入力なし・JSONなし・textなし・説明なし")}
              {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-plain")?.count ?? 0}）` : ""}
            </option>
          </select>
          <select
            aria-label={t("モジュールのID区分数で絞り込み")}
            value={moduleFilters.idSegments}
            onChange={(event) =>
              updateModuleFilters({ idSegments: event.target.value })
            }
          >
            <option value="">{t("モジュールID区分数すべて")}</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
              <option key={segments} value={segments}>
                {t("ID {segments} 区分", { segments })}
                {moduleCounts ? `（${moduleCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの除外ID区分数で絞り込み")}
            value={moduleFilters.excludeIdSegments}
            onChange={(event) =>
              updateModuleFilters({ excludeIdSegments: event.target.value })
            }
          >
            <option value="">{t("モジュール除外ID区分数なし")}</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
              <option key={segments} value={segments}>
                {t("ID {segments} 区分", { segments })}
                {moduleCounts ? `（${moduleCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
              </option>
            ))}
          </select>
          <input
            aria-label={t("モジュールの最小最短項目文字数")}
            placeholder={t("最短項目 ≥ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minShortestLength}
            onChange={(event) =>
              updateModuleFilters({ minShortestLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大最短項目文字数")}
            placeholder={t("最短項目 ≤ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxShortestLength}
            onChange={(event) =>
              updateModuleFilters({ maxShortestLength: event.target.value })
            }
          />
          <select
            aria-label={t("モジュールの全区分で絞り込み")}
            value={moduleFilters.fullCategory}
            onChange={(event) =>
              updateModuleFilters({ fullCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール全区分すべて")}</option>
            {(
              [
                          ["required-json-text-described", t("必須入力あり・JSONあり・textあり・説明あり")],
                          ["required-json-text-plain", t("必須入力あり・JSONあり・textあり・説明なし")],
                          ["required-json-notext-described", t("必須入力あり・JSONあり・textなし・説明あり")],
                          ["required-json-notext-plain", t("必須入力あり・JSONあり・textなし・説明なし")],
                          ["required-nojson-text-described", t("必須入力あり・JSONなし・textあり・説明あり")],
                          ["required-nojson-text-plain", t("必須入力あり・JSONなし・textあり・説明なし")],
                          ["required-nojson-notext-described", t("必須入力あり・JSONなし・textなし・説明あり")],
                          ["required-nojson-notext-plain", t("必須入力あり・JSONなし・textなし・説明なし")],
                          ["optional-json-text-described", t("必須入力なし・JSONあり・textあり・説明あり")],
                          ["optional-json-text-plain", t("必須入力なし・JSONあり・textあり・説明なし")],
                          ["optional-json-notext-described", t("必須入力なし・JSONあり・textなし・説明あり")],
                          ["optional-json-notext-plain", t("必須入力なし・JSONあり・textなし・説明なし")],
                          ["optional-nojson-text-described", t("必須入力なし・JSONなし・textあり・説明あり")],
                          ["optional-nojson-text-plain", t("必須入力なし・JSONなし・textあり・説明なし")],
                          ["optional-nojson-notext-described", t("必須入力なし・JSONなし・textなし・説明あり")],
                          ["optional-nojson-notext-plain", t("必須入力なし・JSONなし・textなし・説明なし")],
              ] as const
            ).flatMap(([extended, label]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).map(([spaceKind, spaceLabel]) => {
                const value = `${extended}-${spaceKind}`;
                const text = `${label}・${spaceLabel}`;
                const count = moduleCounts?.fullCategories.find(
                  (entry) => entry.value === value,
                )?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? text : `${text}（${count}）`}
                  </option>
                );
              }),
            )}
          </select>
          <select
            aria-label={t("モジュールの除外全区分で絞り込み")}
            value={moduleFilters.excludeFullCategory}
            onChange={(event) =>
              updateModuleFilters({ excludeFullCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール除外全区分なし")}</option>
            {(
              [
                          ["required-json-text-described", t("必須入力あり・JSONあり・textあり・説明あり")],
                          ["required-json-text-plain", t("必須入力あり・JSONあり・textあり・説明なし")],
                          ["required-json-notext-described", t("必須入力あり・JSONあり・textなし・説明あり")],
                          ["required-json-notext-plain", t("必須入力あり・JSONあり・textなし・説明なし")],
                          ["required-nojson-text-described", t("必須入力あり・JSONなし・textあり・説明あり")],
                          ["required-nojson-text-plain", t("必須入力あり・JSONなし・textあり・説明なし")],
                          ["required-nojson-notext-described", t("必須入力あり・JSONなし・textなし・説明あり")],
                          ["required-nojson-notext-plain", t("必須入力あり・JSONなし・textなし・説明なし")],
                          ["optional-json-text-described", t("必須入力なし・JSONあり・textあり・説明あり")],
                          ["optional-json-text-plain", t("必須入力なし・JSONあり・textあり・説明なし")],
                          ["optional-json-notext-described", t("必須入力なし・JSONあり・textなし・説明あり")],
                          ["optional-json-notext-plain", t("必須入力なし・JSONあり・textなし・説明なし")],
                          ["optional-nojson-text-described", t("必須入力なし・JSONなし・textあり・説明あり")],
                          ["optional-nojson-text-plain", t("必須入力なし・JSONなし・textあり・説明なし")],
                          ["optional-nojson-notext-described", t("必須入力なし・JSONなし・textなし・説明あり")],
                          ["optional-nojson-notext-plain", t("必須入力なし・JSONなし・textなし・説明なし")],
              ] as const
            ).flatMap(([extended, label]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).map(([spaceKind, spaceLabel]) => {
                const value = `${extended}-${spaceKind}`;
                const text = `${label}・${spaceLabel}`;
                const count = moduleCounts?.fullCategories.find(
                  (entry) => entry.value === value,
                )?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? text : `${text}（${count}）`}
                  </option>
                );
              }),
            )}
          </select>
          <select
            aria-label={t("モジュールのID最初の区分の文字数で絞り込み")}
            value={moduleFilters.idFirstSegmentLength}
            onChange={(event) =>
              updateModuleFilters({ idFirstSegmentLength: event.target.value })
            }
          >
            <option value="">{t("モジュールID最初の区分すべて")}</option>
            {(moduleCounts?.idSegmentLengths.first ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("最初の区分 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの除外ID最初の区分の文字数で絞り込み")}
            value={moduleFilters.excludeIdFirstSegmentLength}
            onChange={(event) =>
              updateModuleFilters({ excludeIdFirstSegmentLength: event.target.value })
            }
          >
            <option value="">{t("モジュール除外ID最初の区分なし")}</option>
            {(moduleCounts?.idSegmentLengths.first ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("最初の区分 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールのID最後の区分の文字数で絞り込み")}
            value={moduleFilters.idLastSegmentLength}
            onChange={(event) =>
              updateModuleFilters({ idLastSegmentLength: event.target.value })
            }
          >
            <option value="">{t("モジュールID最後の区分すべて")}</option>
            {(moduleCounts?.idSegmentLengths.last ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("最後の区分 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの除外ID最後の区分の文字数で絞り込み")}
            value={moduleFilters.excludeIdLastSegmentLength}
            onChange={(event) =>
              updateModuleFilters({ excludeIdLastSegmentLength: event.target.value })
            }
          >
            <option value="">{t("モジュール除外ID最後の区分なし")}</option>
            {(moduleCounts?.idSegmentLengths.last ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("最後の区分 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("モジュールの最小文字数差")}
            placeholder={t("文字数差 ≥ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minLengthSpread}
            onChange={(event) =>
              updateModuleFilters({ minLengthSpread: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大文字数差")}
            placeholder={t("文字数差 ≤ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxLengthSpread}
            onChange={(event) =>
              updateModuleFilters({ maxLengthSpread: event.target.value })
            }
          />
          <select
            aria-label={t("モジュールの完全区分で絞り込み")}
            value={moduleFilters.completeCategory}
            onChange={(event) =>
              updateModuleFilters({ completeCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール完全区分すべて")}</option>
            {(
              [
                ["required-json-text-described", t("必須入力あり・JSONあり・textあり・説明あり")],
                ["required-json-text-plain", t("必須入力あり・JSONあり・textあり・説明なし")],
                ["required-json-notext-described", t("必須入力あり・JSONあり・textなし・説明あり")],
                ["required-json-notext-plain", t("必須入力あり・JSONあり・textなし・説明なし")],
                ["required-nojson-text-described", t("必須入力あり・JSONなし・textあり・説明あり")],
                ["required-nojson-text-plain", t("必須入力あり・JSONなし・textあり・説明なし")],
                ["required-nojson-notext-described", t("必須入力あり・JSONなし・textなし・説明あり")],
                ["required-nojson-notext-plain", t("必須入力あり・JSONなし・textなし・説明なし")],
                ["optional-json-text-described", t("必須入力なし・JSONあり・textあり・説明あり")],
                ["optional-json-text-plain", t("必須入力なし・JSONあり・textあり・説明なし")],
                ["optional-json-notext-described", t("必須入力なし・JSONあり・textなし・説明あり")],
                ["optional-json-notext-plain", t("必須入力なし・JSONあり・textなし・説明なし")],
                ["optional-nojson-text-described", t("必須入力なし・JSONなし・textあり・説明あり")],
                ["optional-nojson-text-plain", t("必須入力なし・JSONなし・textあり・説明なし")],
                ["optional-nojson-notext-described", t("必須入力なし・JSONなし・textなし・説明あり")],
                ["optional-nojson-notext-plain", t("必須入力なし・JSONなし・textなし・説明なし")],
              ] as const
            ).flatMap(([extended, label]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).flatMap(([spaceKind, spaceLabel]) =>
                (
                  [
                    ["spaced", t("説明空白あり")],
                    ["compact", t("説明空白なし")],
                  ] as const
                ).map(([descriptionKind, descriptionLabel]) => {
                  const value = `${extended}-${spaceKind}-description-${descriptionKind}`;
                  const text = `${label}・${spaceLabel}・${descriptionLabel}`;
                  const count = moduleCounts?.completeCategories.find(
                    (entry) => entry.value === value,
                  )?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? text : `${text}（${count}）`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("モジュールの除外完全区分で絞り込み")}
            value={moduleFilters.excludeCompleteCategory}
            onChange={(event) =>
              updateModuleFilters({ excludeCompleteCategory: event.target.value })
            }
          >
            <option value="">{t("モジュール除外完全区分なし")}</option>
            {(
              [
                ["required-json-text-described", t("必須入力あり・JSONあり・textあり・説明あり")],
                ["required-json-text-plain", t("必須入力あり・JSONあり・textあり・説明なし")],
                ["required-json-notext-described", t("必須入力あり・JSONあり・textなし・説明あり")],
                ["required-json-notext-plain", t("必須入力あり・JSONあり・textなし・説明なし")],
                ["required-nojson-text-described", t("必須入力あり・JSONなし・textあり・説明あり")],
                ["required-nojson-text-plain", t("必須入力あり・JSONなし・textあり・説明なし")],
                ["required-nojson-notext-described", t("必須入力あり・JSONなし・textなし・説明あり")],
                ["required-nojson-notext-plain", t("必須入力あり・JSONなし・textなし・説明なし")],
                ["optional-json-text-described", t("必須入力なし・JSONあり・textあり・説明あり")],
                ["optional-json-text-plain", t("必須入力なし・JSONあり・textあり・説明なし")],
                ["optional-json-notext-described", t("必須入力なし・JSONあり・textなし・説明あり")],
                ["optional-json-notext-plain", t("必須入力なし・JSONあり・textなし・説明なし")],
                ["optional-nojson-text-described", t("必須入力なし・JSONなし・textあり・説明あり")],
                ["optional-nojson-text-plain", t("必須入力なし・JSONなし・textあり・説明なし")],
                ["optional-nojson-notext-described", t("必須入力なし・JSONなし・textなし・説明あり")],
                ["optional-nojson-notext-plain", t("必須入力なし・JSONなし・textなし・説明なし")],
              ] as const
            ).flatMap(([extended, label]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).flatMap(([spaceKind, spaceLabel]) =>
                (
                  [
                    ["spaced", t("説明空白あり")],
                    ["compact", t("説明空白なし")],
                  ] as const
                ).map(([descriptionKind, descriptionLabel]) => {
                  const value = `${extended}-${spaceKind}-description-${descriptionKind}`;
                  const text = `${label}・${spaceLabel}・${descriptionLabel}`;
                  const count = moduleCounts?.completeCategories.find(
                    (entry) => entry.value === value,
                  )?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? text : `${text}（${count}）`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("モジュールのカテゴリの文字数で絞り込み")}
            value={moduleFilters.categoryLength}
            onChange={(event) =>
              updateModuleFilters({ categoryLength: event.target.value })
            }
          >
            <option value="">{t("モジュールカテゴリの文字数すべて")}</option>
            {(moduleCounts?.categoryLengths ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("カテゴリ {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの除外カテゴリの文字数で絞り込み")}
            value={moduleFilters.excludeCategoryLength}
            onChange={(event) =>
              updateModuleFilters({ excludeCategoryLength: event.target.value })
            }
          >
            <option value="">{t("モジュール除外カテゴリの文字数なし")}</option>
            {(moduleCounts?.categoryLengths ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("カテゴリ {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの版の文字数で絞り込み")}
            value={moduleFilters.versionLength}
            onChange={(event) =>
              updateModuleFilters({ versionLength: event.target.value })
            }
          >
            <option value="">{t("モジュール版の文字数すべて")}</option>
            {(moduleCounts?.versionLengths ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("版 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("モジュールの除外版の文字数で絞り込み")}
            value={moduleFilters.excludeVersionLength}
            onChange={(event) =>
              updateModuleFilters({ excludeVersionLength: event.target.value })
            }
          >
            <option value="">{t("モジュール除外版の文字数なし")}</option>
            {(moduleCounts?.versionLengths ?? []).map((entry) => (
              <option key={entry.length} value={entry.length}>
                {t("版 {length} 文字", { length: entry.length })}
                {`（${entry.count}）`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("モジュールの最小中央値項目文字数")}
            placeholder={t("中央値項目 ≥ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minMedianLength}
            onChange={(event) =>
              updateModuleFilters({ minMedianLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大中央値項目文字数")}
            placeholder={t("中央値項目 ≤ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxMedianLength}
            onChange={(event) =>
              updateModuleFilters({ maxMedianLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの名前の単語数下限")}
            placeholder={t("名前の単語数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minNameWords}
            onChange={(event) =>
              updateModuleFilters({ minNameWords: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの名前の単語数上限")}
            placeholder={t("名前の単語数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxNameWords}
            onChange={(event) =>
              updateModuleFilters({ maxNameWords: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの説明の単語数下限")}
            placeholder={t("説明の単語数 ≥")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minDescriptionWords}
            onChange={(event) =>
              updateModuleFilters({ minDescriptionWords: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの説明の単語数上限")}
            placeholder={t("説明の単語数 ≤")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxDescriptionWords}
            onChange={(event) =>
              updateModuleFilters({ maxDescriptionWords: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小合計文字数")}
            placeholder={t("合計 ≥ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="30000"
            value={moduleFilters.minTotalLength}
            onChange={(event) =>
              updateModuleFilters({ minTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大合計文字数")}
            placeholder={t("合計 ≤ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="30000"
            value={moduleFilters.maxTotalLength}
            onChange={(event) =>
              updateModuleFilters({ maxTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最小最長項目文字数")}
            placeholder={t("最長項目 ≥ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.minLongestLength}
            onChange={(event) =>
              updateModuleFilters({ minLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("モジュールの最大最長項目文字数")}
            placeholder={t("最長項目 ≤ 文字")}
            type="number"
            inputMode="numeric"
            min="0"
            max="10000"
            value={moduleFilters.maxLongestLength}
            onChange={(event) =>
              updateModuleFilters({ maxLongestLength: event.target.value })
            }
          />
          <label className="pinned-filter">
            <input
              type="checkbox"
              aria-label={t("編集中のモジュールだけ表示")}
              checked={moduleFilters.inRecipeOnly}
              onChange={(event) =>
                updateModuleFilters({ inRecipeOnly: event.target.checked })
              }
            />
            {t("編集中だけ")}
          </label>
          <select
            aria-label={t("モジュールの並び順")}
            value={moduleFilters.sort}
            onChange={(event) =>
              updateModuleFilters({ sort: event.target.value })
            }
          >
            <option value="registry">{t("登録順")}</option>
            <option value="relevance">{t("関連度の高い順")}</option>
            <option value="name-asc">{t("名前の昇順")}</option>
            <option value="name-desc">{t("名前の降順")}</option>
            <option value="category">{t("カテゴリ順")}</option>
            <option value="id-asc">{t("IDの昇順")}</option>
            <option value="id-desc">{t("IDの降順")}</option>
            <option value="ports-asc">{t("ポートの少ない順")}</option>
            <option value="ports-desc">{t("ポートの多い順")}</option>
            <option value="inputs-asc">{t("入力ポートの少ない順")}</option>
            <option value="inputs-desc">{t("入力ポートの多い順")}</option>
            <option value="outputs-asc">{t("出力ポートの少ない順")}</option>
            <option value="outputs-desc">{t("出力ポートの多い順")}</option>
            <option value="category-desc">{t("カテゴリ逆順")}</option>
            <option value="version-asc">{t("版の小さい順")}</option>
            <option value="version-desc">{t("版の大きい順")}</option>
            <option value="name-length-asc">{t("名前の短い順")}</option>
            <option value="name-length-desc">{t("名前の長い順")}</option>
            <option value="description-length-asc">
              {t("説明の短い順")}
            </option>
            <option value="description-length-desc">
              {t("説明の長い順")}
            </option>
            <option value="required-inputs-asc">
              {t("必須入力の少ない順")}
            </option>
            <option value="required-inputs-desc">
              {t("必須入力の多い順")}
            </option>
            <option value="required-first">{t("必須入力ありを優先")}</option>
            <option value="optional-first">{t("必須入力なしを優先")}</option>
            <option value="profile">{t("モジュール複合区分順")}</option>
            <option value="profile-desc">{t("モジュール複合区分逆順")}</option>
            <option value="id-length-asc">{t("IDの短い順")}</option>
            <option value="id-length-desc">{t("IDの長い順")}</option>
            <option value="longest-port-name-asc">
              {t("最長ポート名の短い順")}
            </option>
            <option value="longest-port-name-desc">
              {t("最長ポート名の長い順")}
            </option>
            <option value="optional-inputs-asc">
              {t("任意入力の少ない順")}
            </option>
            <option value="optional-inputs-desc">
              {t("任意入力の多い順")}
            </option>
            <option value="text-ports-asc">
              {t("textポートの少ない順")}
            </option>
            <option value="text-ports-desc">
              {t("textポートの多い順")}
            </option>
            <option value="json-ports-asc">
              {t("jsonポートの少ない順")}
            </option>
            <option value="json-ports-desc">
              {t("jsonポートの多い順")}
            </option>
            <option value="shape">{t("入出力の形区分順")}</option>
            <option value="shape-desc">{t("入出力の形区分逆順")}</option>
            <option value="total-port-name-asc">
              {t("ポート名合計の短い順")}
            </option>
            <option value="total-port-name-desc">
              {t("ポート名合計の長い順")}
            </option>
            <option value="total-port-description-asc">
              {t("ポート説明合計の短い順")}
            </option>
            <option value="total-port-description-desc">
              {t("ポート説明合計の長い順")}
            </option>
            <option value="longest-port-description-asc">
              {t("最長ポート説明の短い順")}
            </option>
            <option value="longest-port-description-desc">
              {t("最長ポート説明の長い順")}
            </option>
            <option value="detail-category">
              {t("モジュール詳細区分順")}
            </option>
            <option value="detail-category-desc">
              {t("モジュール詳細区分逆順")}
            </option>
            <option value="total-length-asc">{t("合計の短い順")}</option>
            <option value="total-length-desc">{t("合計の長い順")}</option>
            <option value="longest-length-asc">
              {t("最長項目の短い順")}
            </option>
            <option value="longest-length-desc">
              {t("最長項目の長い順")}
            </option>
            <option value="extended-category">
              {t("モジュール拡張区分順")}
            </option>
            <option value="extended-category-desc">
              {t("モジュール拡張区分逆順")}
            </option>
            <option value="id-segments-asc">
              {t("ID区分数の少ない順")}
            </option>
            <option value="id-segments-desc">
              {t("ID区分数の多い順")}
            </option>
            <option value="shortest-length-asc">
              {t("最短項目の短い順")}
            </option>
            <option value="shortest-length-desc">
              {t("最短項目の長い順")}
            </option>
            <option value="full-category">
              {t("モジュール全区分順")}
            </option>
            <option value="full-category-desc">
              {t("モジュール全区分逆順")}
            </option>
            <option value="id-first-segment-length-asc">
              {t("ID最初の区分の短い順")}
            </option>
            <option value="id-first-segment-length-desc">
              {t("ID最初の区分の長い順")}
            </option>
            <option value="id-last-segment-length-asc">
              {t("ID最後の区分の短い順")}
            </option>
            <option value="id-last-segment-length-desc">
              {t("ID最後の区分の長い順")}
            </option>
            <option value="length-spread-asc">
              {t("文字数差の小さい順")}
            </option>
            <option value="length-spread-desc">
              {t("文字数差の大きい順")}
            </option>
            <option value="complete-category">{t("モジュール完全区分順")}</option>
            <option value="complete-category-desc">{t("モジュール完全区分逆順")}</option>
            <option value="category-length-asc">{t("カテゴリの短い順")}</option>
            <option value="category-length-desc">{t("カテゴリの長い順")}</option>
            <option value="version-length-asc">{t("版の短い順")}</option>
            <option value="version-length-desc">{t("版の長い順")}</option>
            <option value="median-length-asc">{t("中央値項目の短い順")}</option>
            <option value="median-length-desc">{t("中央値項目の長い順")}</option>
            <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
            <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
            <option value="description-words-asc">{t("説明の単語数の少ない順")}</option>
            <option value="description-words-desc">{t("説明の単語数の多い順")}</option>
          </select>
          <button
            type="button"
            className="secondary"
            disabled={activeModuleListFilterCount(moduleFilters) === 0}
            onClick={() => setModuleFilters(emptyModuleListFilters)}
          >
            {t("条件をクリア")}
            {activeModuleListFilterCount(moduleFilters) > 0
              ? ` (${activeModuleListFilterCount(moduleFilters)})`
              : ""}
          </button>
        </div>
        {moduleListFilterError(moduleFilters) && (
          <p className="empty-state" role="alert">
            {moduleListFilterError(moduleFilters) === "overlap"
              ? t("条件と除外が重なっています。どちらかを変更してください。")
              : t("最小ポート数は最大ポート数以下にしてください。")}
          </p>
        )}
        <p className="history-stats" role="status">
          {t("表示 {visible} / 該当 {total} 件（全 {all} 件）", {
            visible: visibleCatalog.length,
            total: moduleTotal,
            all: moduleTotalAll,
          })}
        </p>
        {visibleCatalog.length === 0 ? (
          <p className="empty-state">
            {t("条件に合うモジュールはありません。")}
          </p>
        ) : null}
        {visibleCatalog.map((module) => (
          <div className="module" key={module.id}>
            <div>
              <b>{module.id}</b>
              <p>{t(module.description)}</p>
            </div>
            <div className="module-actions">
              <span>{t(module.category)}</span>
              <button
                type="button"
                aria-label={t("{moduleId}を追加", { moduleId: module.id })}
                onClick={() => addModule(module.id)}
              >
                {t("追加")}
              </button>
            </div>
          </div>
        ))}
      </aside>
      <form
          className="runner"
          aria-labelledby="recipe-builder-title"
          aria-busy={loading}
          onSubmit={submit}
        >
        <div className="section-title">
          <h2 id="recipe-builder-title">RECIPE BUILDER</h2>
          <b>{nodes.length} steps</b>
        </div>
        <div className="recipe-tools" data-recipe-editor="true">
          <input
            aria-label={t("レシピ名")}
            value={recipeName}
            onChange={(event) =>
              updateEditorField("recipeName", event.target.value)
            }
          />
          <input
            aria-label={t("レシピタグ")}
            placeholder={t("タグ（カンマ区切り）")}
            value={recipeTags}
            onChange={(event) =>
              updateEditorField("recipeTags", event.target.value)
            }
          />
          <input
            aria-label={t("実行タイムアウト（秒）")}
            placeholder={t("タイムアウト秒（空欄=既定、0=無制限）")}
            type="number"
            inputMode="decimal"
            min="0"
            max="3600"
            step="0.1"
            value={recipeTimeoutSeconds}
            onChange={(event) =>
              updateEditorField("recipeTimeoutSeconds", event.target.value)
            }
          />
          <button
            type="button"
            className="secondary"
            aria-keyshortcuts="Control+Z Meta+Z"
            title={t("レシピ編集を取り消す")}
            onClick={undoRecipeEdit}
            disabled={editorHistory.past.length === 0}
          >
            {t("取り消し")}
          </button>
          <button
            type="button"
            className="secondary"
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y"
            title={t("レシピ編集をやり直す")}
            onClick={redoRecipeEdit}
            disabled={editorHistory.future.length === 0}
          >
            {t("やり直し")}
          </button>
          <button
            type="button"
            className="secondary"
            aria-keyshortcuts="Control+S Meta+S"
            onClick={saveRecipe}
          >
            {t("保存")}
          </button>
        </div>
        <div className="draft-status" role="status" aria-live="polite">
          <span>{draftStatusText}</span>
          {(draftStatus.kind === "pending" ||
            draftStatus.kind === "saved" ||
            draftStatus.kind === "restored" ||
            draftStatus.kind === "unavailable") && (
            <button
              type="button"
              className="secondary"
              onClick={discardDraft}
            >
              {t("下書きを破棄")}
            </button>
          )}
        </div>
        <ol className="recipe-editor" data-recipe-editor="true">
          {nodes.map((node, index) => (
            <li className="editor-node" key={node.id}>
              <small>{String(index + 1).padStart(2, "0")}</small>
              <b>{node.moduleId}</b>
              <button
                type="button"
                onClick={() => moveNode(index, -1)}
                disabled={index === 0}
                aria-label={t("{moduleId}を上へ移動", {
                  moduleId: node.moduleId,
                })}
              >
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                onClick={() => moveNode(index, 1)}
                disabled={index === nodes.length - 1}
                aria-label={t("{moduleId}を下へ移動", {
                  moduleId: node.moduleId,
                })}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <button
                type="button"
                onClick={() => removeNode(node.id)}
                aria-label={t("{moduleId}を削除", { moduleId: node.moduleId })}
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ol>
        {nodes.some((node) => node.moduleId === "control.branch") && (
          <>
            <label htmlFor="branch-value">
              {t("条件分岐: 入力に含まれる文字列")}
            </label>
            <input
              id="branch-value"
              data-recipe-editor="true"
              value={branchValue}
              onChange={(event) =>
                updateEditorField("branchValue", event.target.value)
              }
            />
            <label htmlFor="branch-true">{t("真のときに流すテキスト")}</label>
            <input
              id="branch-true"
              data-recipe-editor="true"
              value={branchWhenTrue}
              onChange={(event) =>
                updateEditorField("branchWhenTrue", event.target.value)
              }
            />
            <label htmlFor="branch-false">{t("偽のときに流すテキスト")}</label>
            <input
              id="branch-false"
              data-recipe-editor="true"
              value={branchWhenFalse}
              onChange={(event) =>
                updateEditorField("branchWhenFalse", event.target.value)
              }
            />
          </>
        )}
        {nodes.some((node) => node.moduleId === "knowledge.fetch") && (
          <>
            <label htmlFor="fetch-url">
              {t("外部データ取得: URL（許可ドメインのみ）")}
            </label>
            <input
              id="fetch-url"
              data-recipe-editor="true"
              type="url"
              value={fetchUrl}
              onChange={(event) =>
                updateEditorField("fetchUrl", event.target.value)
              }
            />
          </>
        )}
        {nodes.some((node) => node.moduleId === "text.context") && (
          <>
            <label htmlFor="context">{t("知識モジュールのコンテキスト")}</label>
            <input
              id="context"
              data-recipe-editor="true"
              value={context}
              onChange={(event) =>
                updateEditorField("context", event.target.value)
              }
            />
          </>
        )}
        <label htmlFor="message">{t("メッセージ")}</label>
        <textarea
          id="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="runner-actions">
          <button type="button" className="secondary" onClick={resetRecipe}>
            {t("初期化")}
          </button>
          <button
            type="button"
            className="secondary"
            aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
            onClick={startAsyncJob}
            disabled={
              loading ||
              job?.status === "running" ||
              job?.status === "queued" ||
              nodes.length === 0
            }
          >
            {t("バックグラウンド実行")}
          </button>
          <button
            type="submit"
            aria-keyshortcuts="Control+Enter Meta+Enter"
            disabled={loading || nodes.length === 0}
          >
            {loading ? t("実行中…") : t("レシピを実行")}
          </button>
        </div>
        {job && (
          <>
            <p
              className={`job-status ${job.status}`}
              role="status"
              aria-live="polite"
            >
              JOB {job.status}
              {job.status === "failed" && job.error
                ? ` · ${job.error.message}`
                : ""}
            </p>
            {job.progress && (
              <progress
                className="job-progress"
                aria-label={t("ジョブの進捗")}
                aria-valuetext={`${job.progress.percent}%`}
                max="100"
                value={job.progress.percent}
              >
                {job.progress.percent}%
              </progress>
            )}
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {result && (
          <div className="answer" aria-live="polite">
            <div className="answer-head">
              <span>{t("実行結果")}</span>
              <small>
                {result.mode === "demo"
                  ? "LOCAL DEMO"
                  : "OPENAI-COMPATIBLE LLM"}
              </small>
            </div>
            <p>{result.output?.markdown}</p>
            {result.runId && (
              <small className="run-id">RUN {result.runId}</small>
            )}
            {result.steps && (
              <div className="step-list">
                {result.steps.map((step, index) => (
                  <span key={`${step.moduleId}-${index}`}>
                    <b>
                      {step.moduleId} · {step.durationMs}ms
                    </b>
                    <small>{JSON.stringify(step.output || {})}</small>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </section>
    </>
  );
}
