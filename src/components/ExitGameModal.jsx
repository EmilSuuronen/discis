import React from "react";

export default function ExitGameModal({
  isOpen,
  onClose,
  onSaveAndExit,
  onDiscard,
  t
}) {
  if (!isOpen) return null;

  const getT = (key, fallback) => (t ? t(key) : fallback);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <h2>{getT("exitGameModalTitle", "Exit Round?")}</h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <div className="modal-body">
          <p style={{ lineHeight: 1.5, color: "var(--text)" }}>
            {getT(
              "exitGameModalMessage",
              "Do you want to save this round to history for later, or discard it entirely?"
            )}
          </p>
        </div>

        <div className="modal-actions" style={{ flexDirection: "column", gap: "8px" }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={onSaveAndExit}
          >
            💾 {getT("saveAndExitBtn", "Save & Exit")}
          </button>

          <button
            type="button"
            className="btn btn-danger"
            style={{ width: "100%" }}
            onClick={onDiscard}
          >
            🗑️ {getT("discardGameBtn", "Discard Round")}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%" }}
            onClick={onClose}
          >
            {getT("cancelBtn", "Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
