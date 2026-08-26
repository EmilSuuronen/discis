import React from "react";

export default function Footer({ t }) {
  const getT = (key, fallback) => (t ? t(key) : fallback);

  return (
    <footer className="app-footer">
      <p style={{ marginBottom: "6px" }}>
        <strong>Discis</strong> – {getT("appSubtitle", "Disc Golf Scorecard & Course Directory")}
      </p>
      <p>
        <a
          href="https://discgolfapi.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          {getT("appAttribution", "Course data supplied by DiscGolfAPI")}
        </a>
      </p>
    </footer>
  );
}
