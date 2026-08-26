import React, { useState, useEffect, useCallback } from "react";
import PuttingCanvas3D from "./PuttingCanvas3D";
import { ExitIcon } from "../icons/Icons";

const HIGH_SCORE_KEY = "discis_putting_highscore";

// Generate randomized wind vector
function generateNewWind(streak = 0) {
  // Angle: 0 = Tailwind, 180 = Headwind, 90 = Crosswind Right, 270 = Crosswind Left
  const angleDeg = Math.floor(Math.random() * 360);
  const rad = (angleDeg * Math.PI) / 180;

  // Base speed + slight boost with higher streak (up to 9.5 m/s)
  const baseSpeed = 1.8 + Math.random() * 4.2 + Math.min(3.5, streak * 0.35);
  const speedRounded = Math.round(baseSpeed * 10) / 10;

  // Wind vector components
  const wx = Math.sin(rad) * speedRounded;
  const wz = Math.cos(rad) * speedRounded;

  return {
    speed: speedRounded,
    angleDeg,
    x: wx,
    z: wz
  };
}

// Compute human readable wind label
function getWindLabel(angleDeg, t = (k, d) => d || k) {
  const norm = (angleDeg % 360 + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return t("windTail", "Tailwind (Pushes Down)");
  if (norm >= 22.5 && norm < 67.5) return t("windTailRight", "Tail-Right Cross");
  if (norm >= 67.5 && norm < 112.5) return t("windCrossRight", "Crosswind Right →");
  if (norm >= 112.5 && norm < 157.5) return t("windHeadRight", "Head-Right Cross");
  if (norm >= 157.5 && norm < 202.5) return t("windHead", "Headwind (Lifts & Turns)");
  if (norm >= 202.5 && norm < 247.5) return t("windHeadLeft", "Head-Left Cross");
  if (norm >= 247.5 && norm < 292.5) return t("windCrossLeft", "Crosswind Left ←");
  return t("windTailLeft", "Tail-Left Cross");
}

const ALL_BIOMES = ["meadow", "sakura", "desert", "snow", "nordic"];

const getRandomBiome = (exclude) => {
  const filtered = ALL_BIOMES.filter((b) => b !== exclude);
  return filtered[Math.floor(Math.random() * filtered.length)] || ALL_BIOMES[0];
};

const BIOME_META = {
  meadow: { icon: "🌿", key: "biomeMeadow", fallback: "Spring Meadow" },
  sakura: { icon: "🌸", key: "biomeSakura", fallback: "Sakura Garden" },
  desert: { icon: "🏜️", key: "biomeDesert", fallback: "Desert Dunes" },
  snow: { icon: "❄️", key: "biomeSnow", fallback: "Alpine Winter" },
  nordic: { icon: "🌲", key: "biomeNordic", fallback: "Nordic Forest" }
};

export default function PuttingMinigameScreen({
  onExit,
  distanceUnit = "m",
  t = (k, d) => d || k
}) {
  const [streak, setStreak] = useState(0);
  const [highStreak, setHighStreak] = useState(() => {
    try {
      return parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10);
    } catch (e) {
      return 0;
    }
  });

  const [totalAttempts, setTotalAttempts] = useState(0);
  const [totalMakes, setTotalMakes] = useState(0);

  // Progressive distance: 6m -> 7m -> 8m -> 9m -> 10m -> 11m -> 12m
  const distanceMeters = Math.min(12.0, 7.0 + Math.floor(streak / 3) * 1.0);
  const displayDistance =
    distanceUnit === "ft"
      ? `${Math.round(distanceMeters * 3.28084)} ft`
      : `${distanceMeters.toFixed(1)} m`;

  // Dynamic Scene / Biome variant (randomly chosen and changes on each success or failure)
  const [biome, setBiome] = useState(() => ALL_BIOMES[Math.floor(Math.random() * ALL_BIOMES.length)]);

  // Wind state
  const [wind, setWind] = useState(() => generateNewWind(0));

  // Miss summary modal state
  const [missSummary, setMissSummary] = useState(null);

  // Reset trigger key
  const [resetKey, setResetKey] = useState(0);

  const handlePuttResult = useCallback(
    ({ success, type, message }) => {
      setTotalAttempts((a) => a + 1);

      if (success) {
        setTotalMakes((m) => m + 1);
        setStreak((prev) => {
          const nextStreak = prev + 1;
          if (nextStreak > highStreak) {
            setHighStreak(nextStreak);
            try {
              localStorage.setItem(HIGH_SCORE_KEY, nextStreak.toString());
            } catch (e) {}
          }
          // After each success, generate new wind and transition to a fresh random scene!
          setWind(generateNewWind(nextStreak));
          setBiome((prevB) => getRandomBiome(prevB));
          return nextStreak;
        });
      } else {
        // Miss: record streak summary and reset
        setMissSummary({
          streakEnded: streak,
          type,
          message
        });
        setStreak(0);
        // Reset wind
        setWind(generateNewWind(0));
      }
    },
    [streak, highStreak]
  );

  const handleDismissMiss = () => {
    setMissSummary(null);
    setBiome((prevB) => getRandomBiome(prevB));
    setResetKey((k) => k + 1);
  };

  const accuracyPct =
    totalAttempts > 0 ? Math.round((totalMakes / totalAttempts) * 100) : 0;

  const currentBiomeInfo = BIOME_META[biome] || BIOME_META.meadow;

  return (
    <div className="putting-screen-container">
      {/* Top Header Bar */}
      <header className="putting-header-bar">
        <button
          type="button"
          className="btn-exit-putting"
          onClick={onExit}
          title={t("exitBtn", "Back to Discis")}
          aria-label="Back to main"
        >
          <ExitIcon size={18} />
          <span>{t("backBtn", "Back")}</span>
        </button>

        <div className="putting-header-center">
          <h2 className="putting-title">{t("puttingMinigameTitle", "Putting Challenge")}</h2>
          <span className="putting-subtitle">
            {t("puttingTargetSubtitle", { dist: displayDistance }, `Target: ${displayDistance}`)}
          </span>
        </div>

        {/* Score & Streak Counters */}
        <div className="putting-streak-counters">
          <div className={`streak-badge ${streak > 0 ? "active-streak" : ""}`}>
            <span className="streak-num">{streak}</span>
            <span className="streak-lbl">{t("streakLabel", "STREAK")}</span>
          </div>

          <div className="high-streak-badge">
            <span className="high-streak-num">{highStreak}</span>
            <span className="high-streak-lbl">{t("bestStreakLabel", "BEST")}</span>
          </div>
        </div>
      </header>

      {/* Wind & Condition Bar */}
      <div className="putting-wind-bar">
        <div className="wind-compass-widget">
          <div
            className="wind-arrow-rotator"
            style={{ transform: `rotate(${wind.angleDeg}deg)` }}
            title={`Wind Angle: ${wind.angleDeg}°`}
          >
            ↑
          </div>
          <div className="wind-data-text">
            <div className="wind-speed-main">
              <strong>{wind.speed}</strong> m/s
            </div>
            <div className="wind-dir-desc">{getWindLabel(wind.angleDeg, t)}</div>
          </div>
        </div>

        {/* Scene Biome Badge */}
        <div className="putting-biome-badge" title={t(currentBiomeInfo.key, currentBiomeInfo.fallback)}>
          <span className="biome-icon">{currentBiomeInfo.icon}</span>
          <span className="biome-name">{t(currentBiomeInfo.key, currentBiomeInfo.fallback)}</span>
        </div>

        <div className="putting-distance-badge">
          <span className="dist-val">{displayDistance}</span>
          <span className="dist-c1">{distanceMeters <= 10.0 ? "Circle 1" : "Circle 2"}</span>
        </div>
      </div>

      {/* Main Interactive Putting Field */}
      <div className="putting-field-wrapper">
        <PuttingCanvas3D
          wind={wind}
          distanceMeters={distanceMeters}
          resetKey={resetKey}
          onPuttResult={handlePuttResult}
          streak={streak}
          hasMadePutt={totalMakes > 0}
          biome={biome}
          t={t}
        />
      </div>

      {/* Bottom Session Stats & Controls */}
      <footer className="putting-footer-stats">
        <div className="putting-stat-item">
          <span className="stat-label">{t("makesLabel", "Makes")}</span>
          <span className="stat-val">{totalMakes} / {totalAttempts}</span>
        </div>
        <div className="putting-stat-item">
          <span className="stat-label">{t("accuracyLabel", "Accuracy")}</span>
          <span className="stat-val">{accuracyPct}%</span>
        </div>
        <div className="putting-stat-item">
          <span className="stat-label">{t("puttingDistance", "Distance")}</span>
          <span className="stat-val">{displayDistance}</span>
        </div>
      </footer>

      {/* Miss Summary Modal */}
      {missSummary && (
        <div className="modal-overlay" onClick={handleDismissMiss}>
          <div
            className="modal-card putting-miss-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-labelledby="missDialogTitle"
          >
            <div className="modal-header">
              <h2 id="missDialogTitle">
                {missSummary.streakEnded > 0
                  ? t("streakEndedTitle", "Streak Ended!")
                  : t("puttMissedTitle", "Putt Missed")}
              </h2>
            </div>

            <div className="modal-body text-center" style={{ textAlign: "center", padding: "20px 16px" }}>
              <div className="miss-streak-display">
                <span className="miss-streak-number">{missSummary.streakEnded}</span>
                <span className="miss-streak-caption">{t("puttsInARow", "putts in a row")}</span>
              </div>

              <p className="miss-feedback-msg" style={{ color: "var(--muted)", margin: "12px 0 0" }}>
                {missSummary.message}
              </p>

              {missSummary.streakEnded === highStreak && highStreak > 0 && (
                <div className="new-high-record-tag" style={{ marginTop: "10px", color: "var(--accent)" }}>
                  ★ {t("newBestStreakRecord", "Personal Best Record!")}
                </div>
              )}
            </div>

            <div className="modal-actions" style={{ flexDirection: "column", gap: "8px" }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%" }}
                onClick={handleDismissMiss}
                autoFocus
              >
                {t("tryAgainBtn", "Try Again")}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: "100%" }}
                onClick={onExit}
              >
                {t("backToMainBtn", "Back to Setup")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
