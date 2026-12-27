import React from "react";

import ReactDOM from "react-dom/client";

import App from "./App";
import "@ytd/ui/globals.css";

if (import.meta.env.DEV) {
  await import("@ytd/ui/globals.dev.css");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
