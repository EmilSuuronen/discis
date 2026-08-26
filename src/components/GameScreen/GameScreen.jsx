import React, { useState, useEffect } from "react";
import ScorecardModal from "./ScorecardModal";
import EndGameModal from "./EndGameModal";
import { ExitIcon, ScorecardIcon, UndoIcon } from "../icons/Icons";
import {
  calculatePlayerStats,
  formatScoreVsPar,
  getTeeOrder
} from "../../utils/discGolfLogic";

export default function GameScreen({
  activeGame,
  onUpdateGame,
  onExitGame,
  onNewGame,
  distanceUnit = "m",
  t
}) {
  const { course, players, currentHoleIndex = 0, history = [] } = activeGame;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const totalHoles = holes.length;
  const currentHole = holes[currentHoleIndex] || { number: currentHoleIndex + 1 };

  // Calculate tee honors order for current hole
  const teeOrder = getTeeOrder(players, currentHoleIndex);
  const honorsPlayer = players[teeOrder[0]];

  const [activePlayerIndex, setActivePlayerIndex] = useState(() => teeOrder[0] ?? 0);
  const [isScorecardOpen, setIsScorecardOpen] = useState(false);
  const [isEndGameModalOpen, setIsEndGameModalOpen] = useState(false);

  // Sync activePlayerIndex if players change or out of bounds
  useEffect(() => {
    if (activePlayerIndex >= players.length) {
      setActivePlayerIndex(0);
    }
  }, [players.length, activePlayerIndex]);

  const activePlayer = players[activePlayerIndex] || players[0];
  const activeHoleScore =
    activePlayer && typeof activePlayer.scores[currentHoleIndex] === "number"
      ? activePlayer.scores[currentHoleIndex]
      : null;

  const isCurrentScoreSet = typeof activeHoleScore === "number" && activeHoleScore > 0;

  const allScoredCurrentHole = players.every(
    (p) => typeof p.scores[currentHoleIndex] === "number" && p.scores[currentHoleIndex] > 0
  );

  // Helper to record score for active player on current hole
  const handleSetScore = (scoreValue, autoAdvance = true) => {
    const val = Math.max(1, Math.min(20, parseInt(scoreValue, 10)));

    const previousSnapshot = {
      currentHoleIndex,
      activePlayerIndex,
      players: JSON.parse(JSON.stringify(players))
    };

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
      players: nextPlayers,
      history: [...history, previousSnapshot].slice(-30)
    });

    if (autoAdvance) {
      // Find the next player in tee order who hasn't scored on this hole
      const nextUnscoredIndex = teeOrder.find((pIdx) => {
        if (pIdx === activePlayerIndex) return false;
        return typeof nextPlayers[pIdx].scores[currentHoleIndex] !== "number";
      });

      if (nextUnscoredIndex !== undefined) {
        setActivePlayerIndex(nextUnscoredIndex);
      }
    }
  };

  // Stepper increment / decrement
  const handleStep = (delta) => {
    const current = isCurrentScoreSet ? activeHoleScore : 3;
    const nextVal = Math.max(1, Math.min(20, current + delta));
    handleSetScore(nextVal, false);
  };

  // Undo last action
  const handleUndo = () => {
    if (history.length === 0) return;
    const lastState = history[history.length - 1];
    const newHistory = history.slice(0, -1);

    onUpdateGame({
      ...activeGame,
      players: lastState.players,
      currentHoleIndex: lastState.currentHoleIndex,
      history: newHistory
    });
    setActivePlayerIndex(lastState.activePlayerIndex);
  };

  // Hole Navigation
  const handlePrevHole = () => {
    if (currentHoleIndex > 0) {
      const prevHole = currentHoleIndex - 1;
      onUpdateGame({ ...activeGame, currentHoleIndex: prevHole });
      const newTeeOrder = getTeeOrder(players, prevHole);
      setActivePlayerIndex(newTeeOrder[0]);
    }
  };

  const handleNextHole = () => {
    if (currentHoleIndex < totalHoles - 1) {
      const nextHole = currentHoleIndex + 1;
      onUpdateGame({ ...activeGame, currentHoleIndex: nextHole });
      const newTeeOrder = getTeeOrder(players, nextHole);
      setActivePlayerIndex(newTeeOrder[0]);
    } else {
      setIsEndGameModalOpen(true);
    }
  };

  const handleJumpToHole = (targetIndex) => {
    const validIndex = Math.max(0, Math.min(totalHoles - 1, targetIndex));
    onUpdateGame({ ...activeGame, currentHoleIndex: validIndex });
    const newTeeOrder = getTeeOrder(players, validIndex);
    setActivePlayerIndex(newTeeOrder[0]);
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
              {getT("holeIndicator", { current: currentHole.number, total: totalHoles }, `Hole ${currentHole.number} / ${totalHoles}`)}
            </h1>
            <div className="game-course-subtitle">
              <span>{course.name}</span>
              {course.parTotal && (
                <span className="game-header-par-badge">
                  Par {course.parTotal}
                </span>
              )}
              {currentHole.distanceMeters && (
                <span className="game-header-dist-badge">
                  {distanceUnit === "ft"
                    ? `${Math.round(currentHole.distanceMeters * 3.28084)} ft`
                    : `${currentHole.distanceMeters} m`}
                </span>
              )}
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
              const isCompleted = players.every(
                (p) => typeof p.scores[idx] === "number" && p.scores[idx] > 0
              );

              return (
                <button
                  key={idx}
                  type="button"
                  className={`game-hole-pill ${isActive ? "active" : ""} ${isCompleted && !isActive ? "completed" : ""}`}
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
            title={currentHoleIndex === totalHoles - 1 ? getT("finishRoundBtn", {}, "Finish Round") : getT("nextHoleBtn", {}, "Next Hole")}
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
              {getT("holeTeeHonors", { name: honorsPlayer.name }, `Tee honors: ${honorsPlayer.name}`)}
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
            const isScored = typeof holeScore === "number" && holeScore > 0;
            const stats = calculatePlayerStats(player, holes, course.parTotal);

            return (
              <div
                key={pIdx}
                className={`game-player-card ${isTurn ? "active-turn" : ""}`}
                onClick={() => setActivePlayerIndex(pIdx)}
              >
                <div className="game-player-card-left">
                  <div className="game-player-order-badge">
                    {orderIdx + 1}.
                  </div>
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
                          style={{ borderColor: player.color, color: player.color }}
                        >
                          {getT("playerTurnLabel", { name: player.name }, "Turn")}
                        </span>
                      )}
                    </div>
                    <div className="game-player-stats-subtext">
                      {course.parTotal && stats.scoreVsPar !== null ? (
                        <>
                          <span>{stats.totalThrows} {getT("throwsUnitLabel", {}, "throws")}</span>
                          <span className={`game-vs-par-badge ${stats.scoreVsPar < 0 ? "under-par" : stats.scoreVsPar > 0 ? "over-par" : "even-par"}`}>
                            {formatScoreVsPar(stats.scoreVsPar)}
                          </span>
                        </>
                      ) : (
                        <span>{stats.totalThrows} {getT("throwsUnitLabel", {}, "throws")}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="game-player-card-right">
                  <div
                    className={`game-throw-box ${isScored ? "scored" : "unscored"} ${isTurn ? "active-box" : ""}`}
                    style={isTurn ? { borderColor: player.color } : {}}
                  >
                    {isScored ? holeScore : "-"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="game-status-hint">
          {allScoredCurrentHole
            ? getT("allPlayersCompletedHole", {}, "All players recorded on this hole.")
            : getT("tapToEditPlayerScore", {}, "Tap player to record throws:")}
        </div>
      </section>

      {/* 3. Bottom Keypad: Tactile Numeric Throws Keypad & Controls */}
      <footer className="keypad card game-keypad-card">
        {/* Keypad Grid 1..8 */}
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

        {/* Bottom Actions Row: Stepper, Undo, and Next Action */}
        <div className="keypad-bottom-row">
          <button
            type="button"
            className="btn-stepper"
            onClick={() => handleStep(-1)}
            title="Decrease throws"
            aria-label="Decrease throws"
          >
            -
          </button>
          <button
            type="button"
            className="btn-stepper"
            onClick={() => handleStep(1)}
            title="Increase throws"
            aria-label="Increase throws"
          >
            +
          </button>
          <button
            type="button"
            className="btn-undo"
            onClick={handleUndo}
            disabled={history.length === 0}
            title={getT("undoBtn", {}, "Undo")}
          >
            <UndoIcon size={16} /> {getT("undoBtn", {}, "Undo")}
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
                  (pIdx) => typeof players[pIdx].scores[currentHoleIndex] !== "number" && pIdx !== activePlayerIndex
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

      {/* Full Scorecard Modal */}
      <ScorecardModal
        isOpen={isScorecardOpen}
        onClose={() => setIsScorecardOpen(false)}
        course={course}
        players={players}
        currentHoleIndex={currentHoleIndex}
        onJumpToHole={handleJumpToHole}
        t={t}
      />

      {/* End Game / Leaderboard Modal */}
      <EndGameModal
        isOpen={isEndGameModalOpen}
        course={course}
        players={players}
        onNewGame={onNewGame}
        t={t}
      />
    </main>
  );
}
