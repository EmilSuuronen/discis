import React from "react";
import { FlagFI, FlagEN, FlagSV } from "./icons/Flags";

export default function LanguageModal({
  isOpen,
  onClose,
  currentLanguage,
  onSelectLanguage,
  t
}) {
  if (!isOpen) return null;

  const languages = [
    { code: "fi", name: "Suomi", Flag: FlagFI },
    { code: "en", name: "English", Flag: FlagEN },
    { code: "sv", name: "Svenska", Flag: FlagSV }
  ];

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
          <h2>{getT("languageModalTitle", "Select Language")}</h2>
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
          <p className="card-subtitle">
            {getT("languageModalSubtitle", "Choose application language:")}
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {languages.map(({ code, name, Flag }) => {
              const isSelected = currentLanguage === code;
              return (
                <button
                  key={code}
                  type="button"
                  className={`btn btn-secondary ${isSelected ? "btn-primary" : ""}`}
                  style={{
                    justifyContent: "space-between",
                    padding: "14px 18px",
                    width: "100%"
                  }}
                  onClick={() => {
                    onSelectLanguage(code);
                    onClose();
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <Flag size={24} />
                    <span style={{ fontSize: "1.05rem", fontWeight: 700 }}>{name}</span>
                  </div>
                  {isSelected && <span style={{ fontWeight: 800 }}>✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {getT("closeBtn", "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
