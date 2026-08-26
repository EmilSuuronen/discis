import React from "react";
import { SettingsIcon } from "./icons/Icons";
import { FlagFI, FlagEN, FlagSV } from "./icons/Flags";

export default function Header({
  onOpenSettings,
  onOpenLanguage,
  currentLanguage,
  onBrandClick,
  t
}) {
  const renderFlag = () => {
    switch (currentLanguage) {
      case "en":
        return <FlagEN size={18} />;
      case "sv":
        return <FlagSV size={18} />;
      case "fi":
      default:
        return <FlagFI size={18} />;
    }
  };

  return (
    <header className="app-header">
      <div className="brand-group" onClick={onBrandClick} title="Discis Home">
        <div className="brand-icon-wrapper">
          <img
            src="/icons/icon-192.png"
            alt="Discis"
            className="brand-icon-img"
            width="34"
            height="34"
          />
        </div>
        <div className="brand-text-group">
          <h1 className="brand-title">Discis</h1>
          <span className="brand-subtitle">
            {t("appSubtitle", "Disc Golf Scorecard")}
          </span>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="header-btn lang-btn"
          onClick={onOpenLanguage}
          aria-label={t("languageModalTitle", "Select Language")}
          title={t("languageModalTitle", "Select Language")}
        >
          {renderFlag()}
          <span style={{ textTransform: "uppercase", fontSize: "0.75rem", letterSpacing: "0.05em" }}>
            {currentLanguage}
          </span>
        </button>

        <button
          type="button"
          className="header-btn settings-btn"
          onClick={onOpenSettings}
          aria-label={t("settingsTitle", "Settings")}
          title={t("settingsTitle", "Settings")}
        >
          <SettingsIcon size={18} />
        </button>
      </div>
    </header>
  );
}
