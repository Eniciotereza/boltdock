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
    const diag = `API_KEY loaded: ${Boolean(import.meta.env.VITE_FIREBASE_API_KEY)} | DB_URL loaded: ${Boolean(import.meta.env.VITE_FIREBASE_DATABASE_URL)}`;
    root.render(
      <div style={{ padding: "2rem", color: "#fca5a5", background: "#0b0f17", minHeight: "100vh", fontFamily: "monospace" }}>
        <h2>BoltDock Startup Error</h2>
        <p style={{ color: "#38bdf8", marginTop: "0.75rem" }}>{diag}</p>
        <pre style={{ whiteSpace: "pre-wrap", marginTop: "1rem" }}>{err?.message}</pre>
      </div>
    );
  });