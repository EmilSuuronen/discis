import React, { useState, useEffect } from "react";
import { DiscLogoIcon } from "./icons/Icons";

export default function PwaInstallCard({ t }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const isPwa =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setIsStandalone(isPwa);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      alert("Voit asentaa sovelluksen selaimesi valikosta: 'Lisää aloitusnäyttöön' / 'Add to Home Screen'.");
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  if (isStandalone || dismissed) return null;

  const getT = (key, fallback) => (t ? t(key) : fallback);

  return (
    <section className="card" style={{ background: "var(--row-bg)", position: "relative" }}>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        style={{
          position: "absolute",
          top: "12px",
          right: "12px",
          background: "transparent",
          border: "none",
          color: "var(--muted)",
          fontSize: "1.2rem",
          cursor: "pointer"
        }}
        aria-label="Dismiss"
      >
        &times;
      </button>

      <div style={{ display: "flex", gap: "14px", alignItems: "center", paddingRight: "20px" }}>
        <div className="brand-icon-wrapper" style={{ width: "42px", height: "42px", borderRadius: "10px" }}>
          <img
            src="icons/icon-192.png"
            alt="Discis"
            className="brand-icon-img"
            width="42"
            height="42"
          />
        </div>
        <div>
          <h3 style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text)", marginBottom: "4px" }}>
            {getT("appAvailableTitle", "Discis App Available")}
          </h3>
          <p style={{ fontSize: "0.82rem", color: "var(--muted)", lineHeight: 1.4, marginBottom: "10px" }}>
            {getT("appAvailableText", "Install Discis for offline scorecard tracking.")}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: "6px 14px", fontSize: "0.82rem" }}
            onClick={handleInstall}
          >
            {getT("installAppBtn", "Install App")}
          </button>
        </div>
      </div>
    </section>
  );
}
