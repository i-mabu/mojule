// 🚀 アプリ起動

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import { applyTheme, initialTheme } from "./theme";

// 🎨 保存済みテーマを最初の描画前に反映し、配色のちらつきを避ける。
applyTheme(initialTheme());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
