import React, { useState, useEffect } from "react";

export default function PwaInstallCard({ t }) {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [infoMessage, setInfoMessage] = useState(null);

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

  const getT = (key, fallback) => (t ? t(key) : fallback);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }

    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIos) {
      setInfoMessage(
        getT(
          "pwaInstallIosHint",
          "To install on iOS: Tap the Share button at the bottom of Safari, then choose 'Add to Home Screen'."
        )
      );
    } else {
      setInfoMessage(
        getT(
          "pwaInstallDesktopHint",
          "To install: Click the install icon (⊕) in the browser address bar, or choose 'Install Discis' from the browser menu."
        )
      );
    }
  };

  if (isStandalone || dismissed) return null;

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

      <div style={{ display: "flex", gap: "14px", alignItems: "flex-start", paddingRight: "20px" }}>
        <div className="brand-icon-wrapper" style={{ width: "42px", height: "42px", borderRadius: "10px", flexShrink: 0 }}>
          <img
            src="/icons/icon-192.png"
            alt="Discis"
            className="brand-icon-img"
            width="42"
            height="42"
          />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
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
          {infoMessage && (
            <div
              style={{
                marginTop: "10px",
                padding: "8px 10px",
                background: "rgba(255, 107, 0, 0.12)",
                border: "1px solid rgba(255, 107, 0, 0.3)",
                borderRadius: "6px",
                fontSize: "0.78rem",
                color: "var(--text)",
                lineHeight: 1.4
              }}
            >
              {infoMessage}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
