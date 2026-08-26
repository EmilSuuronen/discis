import React, { useState } from "react";
import { formatGameDate } from "../../utils/savedGamesStorage";
import { formatScoreVsPar } from "../../utils/discGolfLogic";

export default function SavedGamesSection({
  savedGames,
  onDeleteGame,
  onResumeGame,
  onOpenMatrix,
  currentLanguage,
  t
}) {
  const [showAll, setShowAll] = useState(false);

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);

  if (!savedGames || savedGames.length === 0) {
    return (
      <section className="card">
        <h2 className="card-title">
          💾 {getT("savedGamesTitle", {}, "Saved Rounds")}
        </h2>
        <p style={{ fontSize: "0.85rem", color: "var(--muted)", marginTop: "6px" }}>
          {getT("noGamesText", {}, "Play your first round and your scorecard will automatically be saved here.")}
        </p>
      </section>
    );
  }

  const displayedGames = showAll ? savedGames : savedGames.slice(0, 3);

  return (
    <section className="card">
      <div className="card-header">
        <h2 className="card-title">
          💾 {getT("savedGamesTitle", {}, "Saved Rounds")}
        </h2>
        <span style={{ fontSize: "0.82rem", color: "var(--muted)", fontWeight: 600 }}>
          {savedGames.length} {savedGames.length === 1 ? "kierros" : "kierrosta"}
        </span>
      </div>

      <div className="saved-games-list">
        {displayedGames.map((game) => {
          const course = game.course || {};
          const isFinished = game.status === "finished";
          const players = game.players || [];

          return (
            <div key={game.id} className="saved-game-item">
              <div className="saved-game-top">
                <span className="saved-game-course-name">
                  {course.name || "Disc Golf Course"}
                </span>
                <span className="saved-game-date">
                  {formatGameDate(game.timestamp, currentLanguage)}
                </span>
              </div>

              <div className="saved-game-meta-row">
                <span style={{ fontSize: "0.78rem", color: isFinished ? "#10b981" : "#f97316", fontWeight: 700 }}>
                  {isFinished ? `✓ ${getT("statusFinished", {}, "Finished")}` : `⏸ ${getT("statusCancelled", {}, "Incomplete")}`}
                </span>
                <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
                  • {course.holes ? course.holes.length : 18} {getT("holesCount", { count: course.holes ? course.holes.length : 18 }, "holes")}
                </span>
                {game.winnerName && (
                  <span style={{ fontSize: "0.78rem", color: "var(--secondary-accent)", fontWeight: 700 }}>
                    • 🏆 {game.winnerName}
                  </span>
                )}
              </div>

              {/* Players chips */}
              <div className="saved-players-chips-row">
                {players.map((p, idx) => (
                  <div key={idx} className="saved-player-tag">
                    <span
                      className="swatch-dot mini"
                      style={{ backgroundColor: p.color }}
                    />
                    <span>{p.name}</span>
                  </div>
                ))}
              </div>

              {/* Action buttons */}
              <div className="saved-game-actions-row">
                {!isFinished && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onResumeGame(game)}
                  >
                    ▶ {getT("resumeGame", {}, "Resume")}
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onOpenMatrix(game)}
                >
                  📊 {getT("viewScoreboard", {}, "Scorecard")}
                </button>

                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ flex: "0 0 auto", padding: "8px 10px" }}
                  onClick={() => onDeleteGame(game.id)}
                  title={getT("deleteBtn", {}, "Delete")}
                >
                  🗑️
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {savedGames.length > 3 && (
        <div style={{ marginTop: "12px", textAlign: "center" }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowAll(!showAll)}
            style={{ fontSize: "0.85rem" }}
          >
            {showAll
              ? getT("showFewerGames", {}, "Show Fewer")
              : getT("showAllGames", { count: savedGames.length }, `Show All (${savedGames.length})`)}
          </button>
        </div>
      )}
    </section>
  );
}
