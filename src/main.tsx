import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

// Suppress the browser context menu outside inputs so the window feels native.
document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.closest("input") || target.closest("textarea"))) return;
  event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
