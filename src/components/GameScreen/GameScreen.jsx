import React, { useState, useEffect } from "react";
import ScorecardModal from "./ScorecardModal";
import EndGameModal from "./EndGameModal";
import { ExitIcon, ScorecardIcon } from "../icons/Icons";
import {
  calculatePlayerStats,
  formatScoreVsPar,
  formatHoleScore,
  getHoleScoreClass,
  isScoreRecorded,
  getTeeOrder
} from "../../utils/discGolfLogic";
import {
  RELATIVE_SCORE_BUTTONS,
  CUSTOM_SCORE_GRID_VALUES
} from "../../constants/gameConstants";

export default function GameScreen({
  activeGame,
  onUpdateGame,
  onExitGame,
  onNewGame,
  distanceUnit = "m",
  t
}) {
  const { course, players, currentHoleIndex = 0, scoreMode = "relative" } = activeGame;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const totalHoles = holes.length;
  const currentHole = holes[currentHoleIndex] || { number: currentHoleIndex + 1, par: 3 };
  const currentHolePar = currentHole.par || 3;

  // Calculate tee honors order for current hole
  const teeOrder = getTeeOrder(players, currentHoleIndex, scoreMode);
  const honorsPlayer = players[teeOrder[0]];

  const [activePlayerIndex, setActivePlayerIndex] = useState(() => teeOrder[0] ?? 0);
  const [isScorecardOpen, setIsScorecardOpen] = useState(false);
  const [isEndGameModalOpen, setIsEndGameModalOpen] = useState(false);
  const [isCustomScoreModalOpen, setIsCustomScoreModalOpen] = useState(false);

  // Sync activePlayerIndex if players change or out of bounds
  useEffect(() => {
    if (activePlayerIndex >= players.length) {
      setActivePlayerIndex(0);
    }
  }, [players.length, activePlayerIndex]);

  const activePlayer = players[activePlayerIndex] || players[0];
  const activeHoleScore =
    activePlayer && isScoreRecorded(activePlayer.scores[currentHoleIndex], scoreMode)
      ? activePlayer.scores[currentHoleIndex]
      : null;

  const isCurrentScoreSet = isScoreRecorded(activeHoleScore, scoreMode);

  const allScoredCurrentHole = players.every((p) =>
    isScoreRecorded(p.scores[currentHoleIndex], scoreMode)
  );

  const hasAnyScoreOnCurrentHole = players.some((p) =>
    isScoreRecorded(p.scores[currentHoleIndex], scoreMode)
  );

  // Helper to record score for active player on current hole
  const handleSetScore = (scoreValue, autoAdvance = true) => {
    let val = scoreValue;
    if (scoreMode === "throws") {
      val = Math.max(1, Math.min(20, parseInt(scoreValue, 10) || 1));
    } else if (typeof scoreValue === "number") {
      val = Math.max(-2, Math.min(12, scoreValue));
    }

    const nextPlayers = players.map((p, idx) => {
      if (idx === activePlayerIndex) {
        const nextScores = [...p.scores];
        nextScores[currentHoleIndex] = val;
        return { ...p, scores: nextScores };
      }
      return p;
    });

    onUpdateGame({
      ...activeGame,
      players: nextPlayers
    });

    if (autoAdvance) {
      // Find the next player in tee order who hasn't scored on this hole
      const nextUnscoredIndex = teeOrder.find((pIdx) => {
        if (pIdx === activePlayerIndex) return false;
        return !isScoreRecorded(nextPlayers[pIdx].scores[currentHoleIndex], scoreMode);
      });

      if (nextUnscoredIndex !== undefined) {
        setActivePlayerIndex(nextUnscoredIndex);
      }
    }
  };

  // Stepper increment / decrement
  const handleStep = (delta) => {
    if (scoreMode === "relative") {
      if (activeHoleScore === "HIO") {
        handleSetScore(delta > 0 ? -1 : "HIO", false);
        return;
      }
      let currentVal = typeof activeHoleScore === "number" ? activeHoleScore : 0;
      let nextVal = Math.max(-2, Math.min(12, currentVal + delta));
      handleSetScore(nextVal, false);
    } else {
      const current = isCurrentScoreSet ? activeHoleScore : 3;
      const nextVal = Math.max(1, Math.min(20, current + delta));
      handleSetScore(nextVal, false);
    }
  };

  // Hole Navigation
  const handlePrevHole = () => {
    if (currentHoleIndex > 0) {
      const prevHole = currentHoleIndex - 1;
      onUpdateGame({ ...activeGame, currentHoleIndex: prevHole });
      const newTeeOrder = getTeeOrder(players, prevHole, scoreMode);
      setActivePlayerIndex(newTeeOrder[0]);
    }
  };

  const handleNextHole = () => {
    if (currentHoleIndex < totalHoles - 1) {
      const nextHole = currentHoleIndex + 1;
      onUpdateGame({ ...activeGame, currentHoleIndex: nextHole });
      const newTeeOrder = getTeeOrder(players, nextHole, scoreMode);
      setActivePlayerIndex(newTeeOrder[0]);
    } else {
      setIsEndGameModalOpen(true);
    }
  };

  const handleJumpToHole = (targetIndex) => {
    const validIndex = Math.max(0, Math.min(totalHoles - 1, targetIndex));
    onUpdateGame({ ...activeGame, currentHoleIndex: validIndex });
    const newTeeOrder = getTeeOrder(players, validIndex, scoreMode);
    setActivePlayerIndex(newTeeOrder[0]);
  };

  // Toggle score mode dynamically
  const handleToggleScoreMode = () => {
    const nextMode = scoreMode === "relative" ? "throws" : "relative";
    onUpdateGame({
      ...activeGame,
      scoreMode: nextMode
    });
  };

  return (
    <main id="game" className="screen game-screen" style={{ display: "flex" }}>
      {/* 1. Top Bar: Hole, Course Info & Navigation */}
      <header className="game-hole-header">
        <div className="game-header-top-row">
          <button
            type="button"
            className="btn-exit-game"
            onClick={onExitGame}
            title={getT("exitGameBtn", {}, "Exit round")}
            aria-label="Exit round"
          >
            <ExitIcon size={18} />
          </button>

          <div className="game-header-center-info">
            <h1 className="game-hole-title">
              {getT(
                "holeIndicator",
                { current: currentHole.number, total: totalHoles },
                `Hole ${currentHole.number} / ${totalHoles}`
              )}
            </h1>
            <div className="game-course-subtitle">
              <span>{course.name}</span>

              {/* Show Hole Par: in relative mode when first score is inputted (or if set), or course par */}
              {scoreMode === "relative" ? (
                hasAnyScoreOnCurrentHole && (
                  <span className="game-header-par-badge">
                    Par {currentHolePar}
                  </span>
                )
              ) : (
                course.parTotal && (
                  <span className="game-header-par-badge">
                    Par {course.parTotal}
                  </span>
                )
              )}

              {currentHole.distanceMeters && (
                <span className="game-header-dist-badge">
                  {distanceUnit === "ft"
                    ? `${Math.round(currentHole.distanceMeters * 3.28084)} ft`
                    : `${currentHole.distanceMeters} m`}
                </span>
              )}

              <button
                type="button"
                className="score-mode-switch-btn"
                onClick={handleToggleScoreMode}
                title={getT("switchScoreModeTitle", {}, "Switch Score Mode")}
              >
                {scoreMode === "relative" ? "+/-" : "1..8"}
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn-scorecard-header"
            onClick={() => setIsScorecardOpen(true)}
            title={getT("scorecardTitle", {}, "Scorecard")}
            aria-label="Open scorecard"
          >
            <ScorecardIcon size={18} />
          </button>
        </div>

        {/* Quick Hole Navigator Carousel */}
        <div className="game-hole-carousel-row">
          <button
            type="button"
            className="btn-hole-nav-arrow"
            onClick={handlePrevHole}
            disabled={currentHoleIndex === 0}
            title={getT("prevHoleBtn", {}, "Previous Hole")}
            aria-label="Previous Hole"
          >
            ‹
          </button>

          <div className="game-hole-pills-list">
            {holes.map((h, idx) => {
              const isActive = currentHoleIndex === idx;
              const isCompleted = players.every((p) =>
                isScoreRecorded(p.scores[idx], scoreMode)
              );

              return (
                <button
                  key={idx}
                  type="button"
                  className={`game-hole-pill ${isActive ? "active" : ""} ${
                    isCompleted && !isActive ? "completed" : ""
                  }`}
                  onClick={() => handleJumpToHole(idx)}
                >
                  {h.number}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn-hole-nav-arrow"
            onClick={handleNextHole}
            title={
              currentHoleIndex === totalHoles - 1
                ? getT("finishRoundBtn", {}, "Finish Round")
                : getT("nextHoleBtn", {}, "Next Hole")
            }
            aria-label="Next Hole"
          >
            ›
          </button>
        </div>

        {/* Tee Honors Indicator */}
        {honorsPlayer && currentHoleIndex > 0 && (
          <div className="game-tee-honors-strip">
            <span
              className="tee-honors-dot"
              style={{ backgroundColor: honorsPlayer.color }}
            />
            <span>
              {getT(
                "holeTeeHonors",
                { name: honorsPlayer.name },
                `Tee honors: ${honorsPlayer.name}`
              )}
            </span>
          </div>
        )}
      </header>

      {/* 2. Center Board: Live Player Cards on Current Hole */}
      <section className="game-center-board">
        <div className="game-players-list">
          {teeOrder.map((pIdx, orderIdx) => {
            const player = players[pIdx];
            if (!player) return null;

            const isTurn = pIdx === activePlayerIndex;
            const holeScore = player.scores[currentHoleIndex];
            const isScored = isScoreRecorded(holeScore, scoreMode);
            const scoreClass = getHoleScoreClass(holeScore, scoreMode, currentHolePar);
            const stats = calculatePlayerStats(player, holes, course.parTotal, scoreMode);

            return (
              <div
                key={pIdx}
                className={`game-player-card ${isTurn ? "active-turn" : ""}`}
                onClick={() => setActivePlayerIndex(pIdx)}
              >
                <div className="game-player-card-left">
                  <div className="game-player-order-badge">{orderIdx + 1}.</div>
                  <div
                    className="game-player-color-avatar"
                    style={{ backgroundColor: player.color }}
                  >
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="game-player-info">
                    <div className="game-player-name-row">
                      <span className="game-player-name">{player.name}</span>
                      {isTurn && (
                        <span
                          className="game-player-turn-tag"
                          style={{
                            borderColor: player.color,
                            color: player.color
                          }}
                        >
                          {getT("playerTurnLabel", { name: player.name }, "Turn")}
                        </span>
                      )}
                    </div>
                    <div className="game-player-stats-subtext">
                      {scoreMode === "relative" ? (
                        stats.scoreVsPar !== null ? (
                          <span
                            className={`game-vs-par-badge ${
                              stats.scoreVsPar < 0
                                ? "under-par"
                                : stats.scoreVsPar > 0
                                ? "over-par"
                                : "even-par"
                            }`}
                          >
                            {getT(
                              "totalScoreVsParLabel",
                              { score: formatScoreVsPar(stats.scoreVsPar) },
                              `Round: ${formatScoreVsPar(stats.scoreVsPar)}`
                            )}
                          </span>
                        ) : (
                          <span>-</span>
                        )
                      ) : course.parTotal && stats.scoreVsPar !== null ? (
                        <>
                          <span>
                            {stats.totalThrows}{" "}
                            {getT("throwsUnitLabel", {}, "throws")}
                          </span>
                          <span
                            className={`game-vs-par-badge ${
                              stats.scoreVsPar < 0
                                ? "under-par"
                                : stats.scoreVsPar > 0
                                ? "over-par"
                                : "even-par"
                            }`}
                          >
                            {formatScoreVsPar(stats.scoreVsPar)}
                          </span>
                        </>
                      ) : (
                        <span>
                          {stats.totalThrows}{" "}
                          {getT("throwsUnitLabel", {}, "throws")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="game-player-card-right">
                  <div
                    className={`game-throw-box ${
                      isScored ? `scored ${scoreClass}` : "unscored"
                    } ${isTurn ? "active-box" : ""}`}
                    style={isTurn ? { borderColor: player.color } : {}}
                  >
                    {formatHoleScore(holeScore, scoreMode)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="game-status-hint">
          {allScoredCurrentHole
            ? getT("allPlayersCompletedHole", {}, "All players recorded on this hole.")
            : getT("tapToEditPlayerScore", {}, "Tap player to record score:")}
        </div>
      </section>

      {/* 3. Bottom Keypad: Tactile Keypad Card & Controls */}
      <footer className="keypad card game-keypad-card">
        {scoreMode === "relative" ? (
          /* Relative Score Keypad Grid (HIO, -2, -1, E, +1, +2, +3, Custom) */
          <div className="keypad-grid relative-grid" id="keypad">
            {RELATIVE_SCORE_BUTTONS.map((btn) => {
              const isSelected =
                isCurrentScoreSet &&
                (btn.val === activeHoleScore ||
                  (btn.isCustom && typeof activeHoleScore === "number" && activeHoleScore >= 4));

              return (
                <button
                  key={btn.id}
                  type="button"
                  className={`key key-relative ${btn.className} ${isSelected ? "active" : ""}`}
                  onClick={() => {
                    if (btn.isCustom) {
                      setIsCustomScoreModalOpen(true);
                    } else {
                      handleSetScore(btn.val);
                    }
                  }}
                >
                  <span className="key-rel-label">{getT(btn.labelKey, {}, btn.badge)}</span>
                  <span className="key-rel-badge">{btn.badge}</span>
                </button>
              );
            })}
          </div>
        ) : (
          /* Classic Throws Keypad Grid 1..8 */
          <div className="keypad-grid" id="keypad">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => {
              const isSelected = isCurrentScoreSet && activeHoleScore === num;
              return (
                <button
                  key={num}
                  type="button"
                  className={`key ${isSelected ? "active" : ""}`}
                  data-value={num}
                  onClick={() => handleSetScore(num)}
                >
                  {num}
                </button>
              );
            })}
          </div>
        )}

        {/* Bottom Actions Row: Stepper and Next Action */}
        <div className="keypad-bottom-row">
          <button
            type="button"
            className="btn-stepper"
            onClick={() => handleStep(-1)}
            title="Decrease score"
            aria-label="Decrease score"
          >
            -
          </button>
          <button
            type="button"
            className="btn-stepper"
            onClick={() => handleStep(1)}
            title="Increase score"
            aria-label="Increase score"
          >
            +
          </button>

          {allScoredCurrentHole ? (
            currentHoleIndex < totalHoles - 1 ? (
              <button
                type="button"
                className="btn-next-action primary"
                onClick={handleNextHole}
              >
                {getT("nextHoleBtn", {}, "Next Hole")} ›
              </button>
            ) : (
              <button
                type="button"
                className="btn-next-action primary"
                onClick={() => setIsEndGameModalOpen(true)}
              >
                {getT("finishRoundBtn", {}, "Finish Round")}
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn-next-action secondary"
              onClick={() => {
                const nextUnscored = teeOrder.find(
                  (pIdx) =>
                    !isScoreRecorded(players[pIdx].scores[currentHoleIndex], scoreMode) &&
                    pIdx !== activePlayerIndex
                );
                if (nextUnscored !== undefined) {
                  setActivePlayerIndex(nextUnscored);
                } else if (currentHoleIndex < totalHoles - 1) {
                  handleNextHole();
                } else {
                  setIsEndGameModalOpen(true);
                }
              }}
            >
              {getT("nextPlayerBtn", {}, "Next Player")} ›
            </button>
          )}
        </div>
      </footer>

      {/* Custom Score Modal (+4 to +12 in a 3x3 Grid) */}
      {isCustomScoreModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsCustomScoreModalOpen(false)}
        >
          <div
            className="modal-card custom-score-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <div>
                <h2>{getT("customScoreModalTitle", {}, "Custom Score (+4 ... +12)")}</h2>
                <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                  {activePlayer?.name} • {getT("holeIndicator", { current: currentHole.number, total: totalHoles }, `Hole ${currentHole.number}`)}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsCustomScoreModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <p style={{ fontSize: "0.85rem", color: "var(--muted)", marginBottom: "14px" }}>
                {getT("customScoreModalSubtitle", {}, "Select hole score relative to par:")}
              </p>

              <div className="custom-score-3x3-grid">
                {CUSTOM_SCORE_GRID_VALUES.map((row, rowIdx) => (
                  <div key={rowIdx} className="custom-score-row">
                    {row.map((scoreVal) => {
                      const isSelected = activeHoleScore === scoreVal;
                      return (
                        <button
                          key={scoreVal}
                          type="button"
                          className={`custom-score-grid-btn ${isSelected ? "selected" : ""}`}
                          onClick={() => {
                            handleSetScore(scoreVal, true);
                            setIsCustomScoreModalOpen(false);
                          }}
                        >
                          +{scoreVal}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: "100%" }}
                onClick={() => setIsCustomScoreModalOpen(false)}
              >
                {getT("cancelBtn", {}, "Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Scorecard Modal */}
      <ScorecardModal
        isOpen={isScorecardOpen}
        onClose={() => setIsScorecardOpen(false)}
        course={course}
        players={players}
        currentHoleIndex={currentHoleIndex}
        scoreMode={scoreMode}
        onJumpToHole={handleJumpToHole}
        t={t}
      />

      {/* End Game / Leaderboard Modal */}
      <EndGameModal
        isOpen={isEndGameModalOpen}
        course={course}
        players={players}
        scoreMode={scoreMode}
        onNewGame={onNewGame}
        t={t}
      />
    </main>
  );
}
