import React, { useState, useEffect } from "react";
import ScorecardModal from "./ScorecardModal";
import EndGameModal from "./EndGameModal";
import {
  calculatePlayerStats,
  formatScoreVsPar,
  getScoreType,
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

  const [activePlayerIndex, setActivePlayerIndex] = useState(0);
  const [isScorecardOpen, setIsScorecardOpen] = useState(false);
  const [isEndGameModalOpen, setIsEndGameModalOpen] = useState(false);
  const [isEditingHolePar, setIsEditingHolePar] = useState(false);

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const currentHole = holes[currentHoleIndex] || { number: currentHoleIndex + 1, par: 3 };
  const totalHoles = holes.length;

  // Calculate tee honors order for current hole
  const teeOrder = getTeeOrder(players, currentHoleIndex);
  const honorsPlayer = players[teeOrder[0]];

  // If activePlayerIndex is out of bounds, fix it
  useEffect(() => {
    if (activePlayerIndex >= players.length) {
      setActivePlayerIndex(0);
    }
  }, [players.length, activePlayerIndex]);

  const activePlayer = players[activePlayerIndex] || players[0];
  const activeHoleScore =
    activePlayer && typeof activePlayer.scores[currentHoleIndex] === "number"
      ? activePlayer.scores[currentHoleIndex]
      : currentHole.par;

  const isCurrentScoreSet =
    activePlayer && typeof activePlayer.scores[currentHoleIndex] === "number";

  const allScoredCurrentHole = players.every(
    (p) => typeof p.scores[currentHoleIndex] === "number" && p.scores[currentHoleIndex] > 0
  );

  const activePlayerStats = calculatePlayerStats(activePlayer, holes);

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
      const nextUnscoredIndex = teeOrder.find((pIdx) => {
        if (pIdx === activePlayerIndex) return false;
        return typeof nextPlayers[pIdx].scores[currentHoleIndex] !== "number";
      });

      if (nextUnscoredIndex !== undefined) {
        setActivePlayerIndex(nextUnscoredIndex);
      } else {
        const nextIdx = (activePlayerIndex + 1) % players.length;
        setActivePlayerIndex(nextIdx);
      }
    }
  };

  // Stepper increment / decrement
  const handleStep = (delta) => {
    const current = isCurrentScoreSet ? activeHoleScore : currentHole.par;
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

  // Edit current hole par
  const handleUpdateHolePar = (newPar) => {
    const parVal = Math.max(2, Math.min(6, parseInt(newPar, 10) || 3));
    const nextHoles = holes.map((h, idx) => {
      if (idx === currentHoleIndex) {
        return { ...h, par: parVal };
      }
      return h;
    });
    onUpdateGame({
      ...activeGame,
      course: {
        ...course,
        holes: nextHoles,
        parTotal: nextHoles.reduce((acc, h) => acc + h.par, 0)
      }
    });
    setIsEditingHolePar(false);
  };

  const activeScoreType = isCurrentScoreSet
    ? getScoreType(activeHoleScore, currentHole.par)
    : null;

  return (
    <div className="game-screen main-content">
      {/* 1. Top Hole Navigation Header */}
      <section className="hole-nav-header">
        <div className="hole-nav-main-row">
          <button
            type="button"
            className="hole-arrow-btn"
            onClick={handlePrevHole}
            disabled={currentHoleIndex === 0}
            title={getT("prevHoleBtn", {}, "Previous Hole")}
            aria-label={getT("prevHoleBtn", {}, "Previous Hole")}
          >
            ‹
          </button>

          <div className="hole-center-info">
            <div className="hole-number-display">
              {getT("holeIndicator", { current: currentHole.number, total: totalHoles }, `Hole ${currentHole.number} / ${totalHoles}`)}
            </div>

            <div className="hole-par-pill-group">
              {isEditingHolePar ? (
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <select
                    value={currentHole.par}
                    onChange={(e) => handleUpdateHolePar(e.target.value)}
                    autoFocus
                    onBlur={() => setIsEditingHolePar(false)}
                    style={{
                      background: "var(--card-hover)",
                      color: "var(--accent)",
                      border: "1px solid var(--accent)",
                      borderRadius: "6px",
                      padding: "3px 6px",
                      fontWeight: 800,
                      fontSize: "0.85rem"
                    }}
                  >
                    <option value="2">Par 2</option>
                    <option value="3">Par 3</option>
                    <option value="4">Par 4</option>
                    <option value="5">Par 5</option>
                    <option value="6">Par 6</option>
                  </select>
                </div>
              ) : (
                <button
                  type="button"
                  className="hole-par-badge"
                  onClick={() => setIsEditingHolePar(true)}
                  title={getT("editHolePar", {}, "Edit Hole Par")}
                >
                  {getT("holeParLabel", { par: currentHole.par }, `Par ${currentHole.par}`)}
                </button>
              )}

              {currentHole.distanceMeters && (
                <span className="hole-dist-badge">
                  {distanceUnit === "ft" ? `${Math.round(currentHole.distanceMeters * 3.28084)} ft` : `${currentHole.distanceMeters} m`}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="hole-arrow-btn"
            onClick={handleNextHole}
            title={currentHoleIndex === totalHoles - 1 ? getT("finishRoundBtn", {}, "Finish Round") : getT("nextHoleBtn", {}, "Next Hole")}
            aria-label="Next Hole"
          >
            ›
          </button>
        </div>

        {/* Quick Hole Pills Carousel (1..18) */}
        <div className="hole-pills-carousel">
          {holes.map((h, idx) => {
            const isActive = currentHoleIndex === idx;
            const isCompleted = players.every(
              (p) => typeof p.scores[idx] === "number" && p.scores[idx] > 0
            );

            return (
              <button
                key={idx}
                type="button"
                className={`hole-pill-btn ${isActive ? "active" : ""} ${isCompleted && !isActive ? "completed" : ""}`}
                onClick={() => handleJumpToHole(idx)}
                title={`Hole ${h.number} (Par ${h.par})`}
              >
                <span>{h.number}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tee Honors Banner */}
      {honorsPlayer && currentHoleIndex > 0 && (
        <div className="tee-honors-banner">
          <span>{getT("holeTeeHonors", { name: honorsPlayer.name }, `Tee-off honors: ${honorsPlayer.name}`)}</span>
        </div>
      )}

      {/* 2. Active Player Score Input Spotlight Card */}
      <section
        className="player-turn-card"
        style={{ "--player-accent": activePlayer.color }}
      >
        <div className="player-turn-header">
          <div className="player-turn-info">
            <div
              className="player-avatar-badge"
              style={{ backgroundColor: activePlayer.color }}
            >
              {activePlayer.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="player-turn-name">{activePlayer.name}</div>
              <div className="player-turn-score-vs-par">
                {getT(
                  "totalScoreVsParLabel",
                  {
                    score: formatScoreVsPar(activePlayerStats.scoreVsPar),
                    throws: activePlayerStats.totalThrows
                  },
                  `Round: ${formatScoreVsPar(activePlayerStats.scoreVsPar)} (${activePlayerStats.totalThrows} thr)`
                )}
              </div>
            </div>
          </div>

          {/* Quick Player Switcher Arrows */}
          {players.length > 1 && (
            <div className="player-switch-arrows">
              <button
                type="button"
                className="player-switch-btn"
                onClick={() => {
                  const prevIdx = (activePlayerIndex - 1 + players.length) % players.length;
                  setActivePlayerIndex(prevIdx);
                }}
                title={getT("prevPlayerBtn", {}, "Previous Player")}
              >
                ‹
              </button>
              <button
                type="button"
                className="player-switch-btn"
                onClick={() => {
                  const nextIdx = (activePlayerIndex + 1) % players.length;
                  setActivePlayerIndex(nextIdx);
                }}
                title={getT("nextPlayerBtn", {}, "Next Player")}
              >
                ›
              </button>
            </div>
          )}
        </div>

        {/* Large Throws Stepper Section */}
        <div className="throw-counter-section">
          <button
            type="button"
            className="stepper-btn"
            onClick={() => handleStep(-1)}
            aria-label="Decrease throws"
          >
            -
          </button>

          <div className="throw-number-display-box">
            <div className="throw-number-big">
              {isCurrentScoreSet ? activeHoleScore : "-"}
            </div>
            {activeScoreType && (
              <span
                className="throw-relative-score-label"
                style={{
                  backgroundColor: activeScoreType.bg,
                  color: activeScoreType.color
                }}
              >
                {activeScoreType.shortLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            className="stepper-btn"
            onClick={() => handleStep(1)}
            aria-label="Increase throws"
          >
            +
          </button>
        </div>

        {/* Quick Relative Score Buttons Grid */}
        <div className="quick-scores-grid">
          {/* Birdie */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && activeHoleScore === currentHole.par - 1 ? "active" : ""}`}
            style={{ color: "var(--color-birdie)" }}
            onClick={() => handleSetScore(Math.max(1, currentHole.par - 1))}
          >
            <span className="quick-score-name">{getT("termBirdie", {}, "Birdie")}</span>
            <span className="quick-score-diff">{Math.max(1, currentHole.par - 1)}</span>
          </button>

          {/* Par */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && activeHoleScore === currentHole.par ? "active" : ""}`}
            style={{ color: "var(--color-par)" }}
            onClick={() => handleSetScore(currentHole.par)}
          >
            <span className="quick-score-name">{getT("termPar", {}, "Par")}</span>
            <span className="quick-score-diff">{currentHole.par}</span>
          </button>

          {/* Bogey */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && activeHoleScore === currentHole.par + 1 ? "active" : ""}`}
            style={{ color: "var(--color-bogey)" }}
            onClick={() => handleSetScore(currentHole.par + 1)}
          >
            <span className="quick-score-name">{getT("termBogey", {}, "Bogey")}</span>
            <span className="quick-score-diff">{currentHole.par + 1}</span>
          </button>

          {/* Eagle / Ace */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && (activeHoleScore === 1 || activeHoleScore <= currentHole.par - 2) ? "active" : ""}`}
            style={{ color: "var(--color-eagle)" }}
            onClick={() => handleSetScore(Math.max(1, currentHole.par - 2))}
          >
            <span className="quick-score-name">{getT("termEagle", {}, "Eagle / Ace")}</span>
            <span className="quick-score-diff">{Math.max(1, currentHole.par - 2)}</span>
          </button>

          {/* Double Bogey */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && activeHoleScore === currentHole.par + 2 ? "active" : ""}`}
            style={{ color: "var(--color-double)" }}
            onClick={() => handleSetScore(currentHole.par + 2)}
          >
            <span className="quick-score-name">{getT("termDoubleBogey", {}, "Double")}</span>
            <span className="quick-score-diff">{currentHole.par + 2}</span>
          </button>

          {/* Triple+ Bogey */}
          <button
            type="button"
            className={`quick-score-btn ${isCurrentScoreSet && activeHoleScore >= currentHole.par + 3 ? "active" : ""}`}
            style={{ color: "var(--color-triple)" }}
            onClick={() => handleSetScore(currentHole.par + 3)}
          >
            <span className="quick-score-name">{getT("termTripleBogey", {}, "Triple+")}</span>
            <span className="quick-score-diff">{currentHole.par + 3}</span>
          </button>
        </div>

        {/* Direct Numeric Keypad Row [1..8+] */}
        <div className="direct-numbers-row">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => {
            const isSelected = isCurrentScoreSet && activeHoleScore === num;
            return (
              <button
                key={num}
                type="button"
                className={`direct-num-btn ${isSelected ? "active" : ""}`}
                onClick={() => handleSetScore(num)}
              >
                {num}
              </button>
            );
          })}
        </div>

        {/* OB Penalty Button */}
        <button
          type="button"
          className="ob-penalty-btn"
          onClick={() => {
            const cur = isCurrentScoreSet ? activeHoleScore : currentHole.par;
            handleSetScore(cur + 1, false);
          }}
        >
          {getT("obPenaltyBtn", {}, "OB (+1 Penalty)")}
        </button>
      </section>

      {/* 3. Hole Summary Strip (All players on this hole) */}
      <section className="hole-players-strip-card">
        <div className="hole-players-strip-title">
          {allScoredCurrentHole
            ? getT("allPlayersCompletedHole", {}, "All players recorded on this hole.")
            : getT("tapToEditPlayerScore", {}, "Tap player to edit score:")}
        </div>

        <div className="hole-players-grid">
          {players.map((player, idx) => {
            const score = player.scores[currentHoleIndex];
            const isSet = typeof score === "number" && score > 0;
            const scoreType = isSet ? getScoreType(score, currentHole.par) : null;
            const isActive = activePlayerIndex === idx;

            return (
              <div
                key={idx}
                className={`hole-player-item ${isActive ? "active" : ""}`}
                onClick={() => {
                  setActivePlayerIndex(idx);
                }}
              >
                <div className="hole-player-left">
                  <span
                    className="hole-player-dot"
                    style={{ backgroundColor: player.color }}
                  />
                  <span className="hole-player-name">{player.name}</span>
                </div>

                <div
                  className="hole-player-score-badge"
                  style={{
                    backgroundColor: scoreType ? scoreType.bg : "transparent",
                    color: scoreType ? scoreType.color : "var(--muted)"
                  }}
                >
                  {isSet ? score : "-"}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Bottom Game Action Bar */}
      <div className="game-bottom-bar">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onExitGame}
          style={{ flex: "0 0 auto", padding: "10px 14px", fontSize: "0.85rem" }}
          title={getT("exitGameBtn", {}, "Exit")}
        >
          {getT("exitGameBtn", {}, "Exit")}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleUndo}
          disabled={history.length === 0}
          style={{ flex: "0 0 auto", padding: "10px 14px", fontSize: "0.85rem", opacity: history.length === 0 ? 0.3 : 1 }}
          title={getT("undoBtn", {}, "Undo")}
        >
          {getT("undoBtn", {}, "Undo")}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setIsScorecardOpen(true)}
          style={{ padding: "10px 12px", fontSize: "0.85rem" }}
        >
          {getT("openScorecardBtn", {}, "Scorecard")}
        </button>

        {currentHoleIndex < totalHoles - 1 ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleNextHole}
          >
            {getT("nextHoleBtn", {}, "Next Hole")}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsEndGameModalOpen(true)}
          >
            {getT("finishRoundBtn", {}, "Finish Round")}
          </button>
        )}
      </div>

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
    </div>
  );
}
