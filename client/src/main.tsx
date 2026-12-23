// 🚀 アプリ起動

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import { applyTheme, initialTheme } from "./theme";
import { applyDensity, initialDensity } from "./density";

// 🎨 保存済みテーマを最初の描画前に反映し、配色のちらつきを避ける。
applyTheme(initialTheme());
// 📏 保存済み表示密度も最初の描画前に反映し、余白のちらつきを避ける。
applyDensity(initialDensity());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
