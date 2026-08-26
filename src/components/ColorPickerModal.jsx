import React from "react";
import { PLAYER_COLORS } from "../constants/gameConstants";

export default function ColorPickerModal({
  isOpen,
  onClose,
  selectedColor,
  onSelectColor,
  playerName = "",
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
          <h2>{getT("colorPickerTitle", "Player Color")}</h2>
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
            {playerName ? `${playerName}: ` : ""}
            {getT("colorPickerSubtitle", "Choose signature color:")}
          </p>

          <div className="color-picker-grid">
            {PLAYER_COLORS.map((color) => {
              const isSelected = selectedColor === color;
              return (
                <button
                  key={color}
                  type="button"
                  className={`color-swatch-circle ${isSelected ? "selected" : ""}`}
                  style={{ backgroundColor: color }}
                  onClick={() => {
                    onSelectColor(color);
                    onClose();
                  }}
                  aria-label={`Color ${color}`}
                />
              );
            })}
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {getT("cancelBtn", "Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
