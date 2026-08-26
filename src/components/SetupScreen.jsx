import React, { useRef, useState } from "react";
import PwaInstallCard from "./PwaInstallCard";
import ColorPickerModal from "./ColorPickerModal";
import SavedGamesSection from "./SavedGames/SavedGamesSection";
import { TargetIcon, WindIcon, PlayIcon } from "./icons/Icons";
import { getRandomPlayerColor, RECENT_PLAYERS_KEY } from "../constants/gameConstants";

export default function SetupScreen({
  setupPlayers,
  setSetupPlayers,
  onProceedToCourseSelection,
  onQuickStart,
  onRandomizeOrder,
  onAddPlayer,
  showAlert,
  savedGames,
  onDeleteGame,
  onResumeGame,
  onOpenMatrix,
  onOpenPutting,
  currentLanguage,
  t
}) {
  const inputRefs = useRef([]);
  const [colorPickerIndex, setColorPickerIndex] = useState(null);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  // Recent players stored in localStorage (empty array by default)
  const [recentPlayers, setRecentPlayers] = useState(() => {
    try {
      const raw = localStorage.getItem(RECENT_PLAYERS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  });

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);

  const handleRemovePlayer = (index) => {
    setSetupPlayers((prev) => prev.filter((_, i) => i !== index));
  };

  const handleChangeName = (index, value) => {
    setSetupPlayers((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], name: value };
      return next;
    });
  };

  const handleChangeColor = (colorHex) => {
    if (colorPickerIndex !== null && colorPickerIndex >= 0) {
      setSetupPlayers((prev) => {
        const next = [...prev];
        if (next[colorPickerIndex]) {
          next[colorPickerIndex] = { ...next[colorPickerIndex], color: colorHex };
        }
        return next;
      });
    }
  };

  const handleAddRecentPlayer = (name) => {
    if (setupPlayers.some((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase())) {
      return;
    }
    const usedColors = setupPlayers.map((p) => p.color);
    const nextColor = getRandomPlayerColor(usedColors);
    setSetupPlayers((prev) => [...prev, { name, color: nextColor }]);
  };

  // Drag and Drop (Desktop & Touch)
  const touchDraggedIndexRef = useRef(null);
  const touchTargetIndexRef = useRef(null);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", index.toString());
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    setSetupPlayers((prev) => {
      const next = [...prev];
      const [movedItem] = next.splice(draggedIndex, 1);
      next.splice(dropIndex, 0, movedItem);
      return next;
    });

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleTouchStart = (e, index) => {
    touchDraggedIndexRef.current = index;
    touchTargetIndexRef.current = index;
    setDraggedIndex(index);
    setDragOverIndex(index);
  };

  const handleTouchMove = (e) => {
    if (touchDraggedIndexRef.current === null) return;
    if (e.cancelable) e.preventDefault();

    const touch = e.touches[0];
    const element = document.elementFromPoint(touch.clientX, touch.clientY);
    if (!element) return;

    const row = element.closest(".player-row");
    if (row && row.dataset.index !== undefined) {
      const targetIndex = parseInt(row.dataset.index, 10);
      if (!isNaN(targetIndex) && targetIndex !== touchTargetIndexRef.current) {
        touchTargetIndexRef.current = targetIndex;
        setDragOverIndex(targetIndex);
      }
    }
  };

  const handleTouchEnd = () => {
    const fromIndex = touchDraggedIndexRef.current;
    const toIndex = touchTargetIndexRef.current;

    if (fromIndex !== null && toIndex !== null && fromIndex !== toIndex) {
      setSetupPlayers((prev) => {
        const next = [...prev];
        const [movedItem] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, movedItem);
        return next;
      });
    }

    touchDraggedIndexRef.current = null;
    touchTargetIndexRef.current = null;
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (index === setupPlayers.length - 1) {
        onAddPlayer("", true, inputRefs);
      } else if (index >= 0 && index < setupPlayers.length - 1) {
        if (inputRefs.current[index + 1]) {
          inputRefs.current[index + 1].focus();
          inputRefs.current[index + 1].select();
        }
      }
    }
  };

  const handleProceed = () => {
    if (setupPlayers.length === 0) {
      showAlert(getT("minPlayersAlert", {}, "Add at least one player!"), getT("playersTitle", {}, "Players"));
      return;
    }
    // Save player names to recent players
    try {
      const currentNames = setupPlayers
        .map((p) => p.name.trim())
        .filter((n) => n.length > 0);
      const combined = Array.from(new Set([...currentNames, ...recentPlayers])).slice(0, 10);
      localStorage.setItem(RECENT_PLAYERS_KEY, JSON.stringify(combined));
      setRecentPlayers(combined);
    } catch (e) {
      // ignore
    }
    onProceedToCourseSelection();
  };

  const activeColorPickerPlayer =
    colorPickerIndex !== null && setupPlayers[colorPickerIndex]
      ? setupPlayers[colorPickerIndex]
      : null;

  return (
    <main className="main-content">
      {/* 1. Players Setup Card */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            {getT("playersTitle", {}, "Players")}
          </h2>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)", fontWeight: 600 }}>
            {setupPlayers.length}
          </span>
        </div>

        <p className="card-subtitle">
          {getT("turnOrderHint", {}, "Drag players to rearrange starting tee order.")}
        </p>

        {/* Players List */}
        <div className="players-list">
          {setupPlayers.map((player, index) => {
            const isDragged = draggedIndex === index;
            const isDragOver = dragOverIndex === index;

            return (
              <div
                key={index}
                data-index={index}
                className={`player-row ${isDragged ? "dragged" : ""} ${isDragOver ? "drag-over" : ""}`}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
              >
                <div
                  className="drag-handle"
                  onTouchStart={(e) => handleTouchStart(e, index)}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  title="Drag to reorder"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="9" cy="5" r="1.5" fill="currentColor" />
                    <circle cx="15" cy="5" r="1.5" fill="currentColor" />
                    <circle cx="9" cy="12" r="1.5" fill="currentColor" />
                    <circle cx="15" cy="12" r="1.5" fill="currentColor" />
                    <circle cx="9" cy="19" r="1.5" fill="currentColor" />
                    <circle cx="15" cy="19" r="1.5" fill="currentColor" />
                  </svg>
                </div>

                <button
                  type="button"
                  className="player-color-btn"
                  style={{ backgroundColor: player.color }}
                  onClick={() => setColorPickerIndex(index)}
                  title={getT("colorPickerTitle", {}, "Player Color")}
                  aria-label={getT("colorPickerTitle", {}, "Player Color")}
                />

                <div className="player-input-wrapper">
                  <input
                    ref={(el) => (inputRefs.current[index] = el)}
                    type="text"
                    className="player-name-input"
                    value={player.name}
                    onChange={(e) => handleChangeName(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    placeholder={getT("playerPlaceholder", { num: index + 1 }, `Player ${index + 1}`)}
                    maxLength={24}
                  />
                </div>

                <button
                  type="button"
                  className="player-remove-btn"
                  onClick={() => handleRemovePlayer(index)}
                  title={getT("removePlayer", {}, "Remove Player")}
                  aria-label={getT("removePlayer", {}, "Remove Player")}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>

        {/* Player Action Buttons */}
        <div className="player-actions-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onAddPlayer("", true, inputRefs)}
          >
            + {getT("addPlayer", {}, "Add player")}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onRandomizeOrder}
          >
            {getT("randomizeOrder", {}, "Randomize order")}
          </button>
        </div>

        {/* Recent Players Quick Chips (only if user has played before) */}
        {recentPlayers && recentPlayers.length > 0 && (
          <div className="recent-players-box">
            <div className="recent-players-title">
              {getT("recentPlayersTitle", {}, "Recent players:")}
            </div>
            <div className="recent-players-chips">
              {recentPlayers.map((name, i) => {
                const isAlreadyAdded = setupPlayers.some(
                  (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
                );
                if (isAlreadyAdded) return null;
                return (
                  <button
                    key={i}
                    type="button"
                    className="player-chip"
                    onClick={() => handleAddRecentPlayer(name)}
                  >
                    + {name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Next Action */}
        <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <button
            type="button"
            className="btn btn-primary btn-large"
            onClick={handleProceed}
          >
            {getT("selectCourseBtn", {}, "Select Course")}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onQuickStart}
            style={{ fontSize: "0.88rem" }}
          >
            {getT("quickStartBtn", {}, "Quick Start (18 Holes)")}
          </button>
        </div>
      </section>

      {/* Putting Practice Minigame Card */}
      {onOpenPutting && (() => {
        let bestStreak = 0;
        try {
          bestStreak = parseInt(localStorage.getItem("discis_putting_highscore") || "0", 10);
        } catch (e) {
          bestStreak = 0;
        }

        return (
          <section
            className="putting-challenge-card"
            onClick={onOpenPutting}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenPutting();
              }
            }}
            aria-label={getT("puttingChallengeCardTitle", {}, "Putting Range & Wind Challenge")}
          >
            <div className="putting-card-backdrop-glow" />

            <div className="putting-card-inner">
              <div className="putting-card-badge-row">
                <span className="putting-badge-tag">
                  <span className="putting-badge-dot" />
                  3D MINI CHALLENGE
                </span>
                {bestStreak > 0 && (
                  <span className="putting-record-pill">
                    <span className="record-fire">🔥</span>
                    {getT("bestStreakLabel", {}, "Record")}: <strong>{bestStreak}</strong>
                  </span>
                )}
              </div>

              <div className="putting-card-main">
                <div className="putting-card-icon-col">
                  <div className="putting-visual-icon">
                    <TargetIcon size={26} />
                    <div className="putting-icon-disc" />
                  </div>
                </div>

                <div className="putting-card-text">
                  <h3 className="putting-card-title">
                    {getT("puttingChallengeCardTitle", {}, "Putting Range & Wind Challenge")}
                  </h3>
                  <p className="putting-card-desc">
                    {getT(
                      "puttingChallengeCardDesc",
                      {},
                      "Putt into the basket and build the longest streak possible as wind speed and direction shift with every make."
                    )}
                  </p>

                  <div className="putting-features-chips">
                    <span className="putting-chip">
                      <TargetIcon size={12} />
                      <span>3D Physics</span>
                    </span>
                    <span className="putting-chip">
                      <WindIcon size={12} />
                      <span>Dynamic Wind</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="putting-card-cta-row">
                <button
                  type="button"
                  className="putting-play-cta-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPutting();
                  }}
                >
                  <span>{getT("playPuttingGameBtn", {}, "Play Putting Challenge")}</span>
                  <PlayIcon size={13} className="play-arrow" />
                </button>
              </div>
            </div>
          </section>
        );
      })()}

      {/* 2. PWA Install Card */}
      <PwaInstallCard t={t} />

      {/* 4. Saved Games Section */}
      <SavedGamesSection
        savedGames={savedGames}
        onDeleteGame={onDeleteGame}
        onResumeGame={onResumeGame}
        onOpenMatrix={onOpenMatrix}
        currentLanguage={currentLanguage}
        t={t}
      />

      {/* Color Picker Modal */}
      <ColorPickerModal
        isOpen={colorPickerIndex !== null}
        onClose={() => setColorPickerIndex(null)}
        selectedColor={activeColorPickerPlayer ? activeColorPickerPlayer.color : ""}
        onSelectColor={handleChangeColor}
        playerName={activeColorPickerPlayer ? activeColorPickerPlayer.name : ""}
        t={t}
      />
    </main>
  );
}
