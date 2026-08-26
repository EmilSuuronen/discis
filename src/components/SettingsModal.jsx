import React from "react";
import { THEME_CONFIGS } from "../constants/gameConstants";

export default function SettingsModal({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
  distanceUnit,
  onToggleUnit,
  soundEnabled,
  onToggleSound,
  onClearData,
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
          <h2>{getT("settingsTitle", "Settings")}</h2>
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
          {/* Theme Section */}
          <section>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "4px" }}>
              {getT("themeSectionTitle", "Color Theme")}
            </h3>
            <p className="card-subtitle">
              {getT("themeSectionSubtitle", "Choose visual theme:")}
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {THEME_CONFIGS.map((theme) => {
                const isSelected = currentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`btn btn-secondary ${isSelected ? "selected" : ""}`}
                    style={{
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      borderColor: isSelected ? "var(--accent)" : "var(--card-border)",
                      background: isSelected ? "var(--card-hover)" : "var(--row-bg)"
                    }}
                    onClick={() => onSelectTheme(theme.id)}
                  >
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "var(--text)" }}>
                        {getT(theme.nameKey, theme.id)}
                        {isSelected && <span style={{ color: "var(--accent)", marginLeft: "6px" }}>✓</span>}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: "2px" }}>
                        {getT(theme.descKey, "")}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "4px" }}>
                      {theme.swatches.map((swatch, idx) => (
                        <span
                          key={idx}
                          className="swatch-dot mini"
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Units Section */}
          <section style={{ borderTop: "1px solid var(--card-border)", paddingTop: "14px" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "4px" }}>
              {getT("unitsSectionTitle", "Distance Unit")}
            </h3>
            <p className="card-subtitle">
              {getT("unitsSectionSubtitle", "Hole length unit:")}
            </p>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className={`btn ${distanceUnit === "m" ? "btn-primary" : "btn-secondary"}`}
                style={{ flex: 1 }}
                onClick={() => onToggleUnit("m")}
              >
                {getT("unitMeters", "Meters (m)")}
              </button>
              <button
                type="button"
                className={`btn ${distanceUnit === "ft" ? "btn-primary" : "btn-secondary"}`}
                style={{ flex: 1 }}
                onClick={() => onToggleUnit("ft")}
              >
                {getT("unitFeet", "Feet (ft)")}
              </button>
            </div>
          </section>

          {/* Audio Section */}
          <section style={{ borderTop: "1px solid var(--card-border)", paddingTop: "14px" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "4px" }}>
              {getT("soundSectionTitle", "Audio & Feedback")}
            </h3>
            <p className="card-subtitle">
              {getT("soundSectionSubtitle", "Synthesized sound effects:")}
            </p>

            <button
              type="button"
              className={`btn ${soundEnabled ? "btn-primary" : "btn-secondary"}`}
              style={{ width: "100%" }}
              onClick={onToggleSound}
            >
              {soundEnabled ? `🔊 ${getT("soundEnabled", "Sounds Enabled")}` : `🔇 ${getT("soundDisabled", "Sounds Muted")}`}
            </button>
          </section>

          {/* Danger Zone: Clear Data */}
          <section style={{ borderTop: "1px solid var(--card-border)", paddingTop: "14px" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "4px", color: "var(--danger)" }}>
              {getT("dataSectionTitle", "Data & Storage")}
            </h3>
            <p className="card-subtitle">
              {getT("dataSectionSubtitle", "Clear stored rounds and cached course data:")}
            </p>

            <button
              type="button"
              className="btn btn-danger"
              style={{ width: "100%" }}
              onClick={onClearData}
            >
              {getT("clearDataBtn", "Clear Storage & Cache")}
            </button>
          </section>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {getT("doneBtn", "Done")}
          </button>
        </div>
      </div>
    </div>
  );
}
