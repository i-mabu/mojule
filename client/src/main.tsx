// 🚀 アプリ起動

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import { applyTheme, initialTheme } from "./theme";
import { applyDensity, initialDensity } from "./density";
import { registerServiceWorker } from "./pwa";

// 🎨 保存済みテーマを最初の描画前に反映し、配色のちらつきを避ける。
applyTheme(initialTheme());
// 📏 保存済み表示密度も最初の描画前に反映し、余白のちらつきを避ける。
applyDensity(initialDensity());

// 📱 本番でのみ Service Worker を登録し、ホーム画面追加と
// オフライン時の控えを有効にする（オンライン時はネットワーク優先）。
registerServiceWorker();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
