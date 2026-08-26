import React from "react";

export default function ModalDialog({ modal, onClose }) {
  if (!modal || !modal.open) return null;

  const {
    title,
    message,
    confirmText = "OK",
    cancelText = "Cancel",
    showCancel = false,
    onConfirm,
    onCancel,
    preventBackdropClose = false
  } = modal;

  const handleBackdropClick = () => {
    if (!preventBackdropClose) {
      if (onCancel) onCancel();
      else onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={handleBackdropClick}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-header">
          <h2 id="modal-title">{title}</h2>
          {!preventBackdropClose && (
            <button
              type="button"
              className="modal-close-btn"
              onClick={onCancel || onClose}
              aria-label="Close"
            >
              &times;
            </button>
          )}
        </div>

        <div className="modal-body">
          <p style={{ whiteSpace: "pre-line", lineHeight: 1.5, color: "var(--text)" }}>
            {message}
          </p>
        </div>

        <div className="modal-actions">
          {showCancel && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel || onClose}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={onConfirm || onClose}
            autoFocus
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
