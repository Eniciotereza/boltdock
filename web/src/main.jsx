import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const root = createRoot(document.getElementById("root"));

import("./App.jsx")
  .then(({ default: App }) => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  })
  .catch((err) => {
    root.render(
      <div style={{ padding: "2rem", color: "#fca5a5", background: "#0b0f17", minHeight: "100vh", fontFamily: "monospace" }}>
        <h2>BoltDock Startup Error</h2>
        <pre style={{ whiteSpace: "pre-wrap", marginTop: "1rem" }}>{err?.stack || err?.message || String(err)}</pre>
      </div>
    );
  });