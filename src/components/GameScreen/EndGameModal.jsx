import React, { useState } from "react";
import {
  calculateLeaderboard,
  calculatePlayerStats,
  formatScoreVsPar
} from "../../utils/discGolfLogic";
import { TrophyIcon } from "../icons/Icons";

export default function EndGameModal({
  isOpen,
  course,
  players,
  onNewGame,
  t
}) {
  const [copyFeedback, setCopyFeedback] = useState(false);

  if (!isOpen || !course || !players) return null;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const leaderboard = calculateLeaderboard(players, holes);
  const winner = leaderboard[0];

  const handleShare = () => {
    try {
      let text = `⛳ Discis Disc Golf Round Summary\n`;
      text += `Course: ${course.name} (${holes.length} holes, Par ${course.parTotal || 54})\n\n`;
      text += `🏆 Leaderboard:\n`;

      leaderboard.forEach((p, idx) => {
        const placeStr = p.isTied ? `T${p.rank}` : `${p.rank}.`;
        const vsParStr = formatScoreVsPar(p.scoreVsPar);
        text += `${placeStr} ${p.name}: ${vsParStr} (${p.totalThrows} throws)\n`;
      });

      text += `\nTracked with Discis – Disc Golf Scorecard`;

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
        setCopyFeedback(true);
        setTimeout(() => setCopyFeedback(false), 3000);
      } else {
        alert(text);
      }
    } catch (e) {
      console.warn("Could not copy scorecard:", e);
    }
  };

  return (
    <div className="modal-overlay">
      <div
        className="modal-card"
        style={{ maxWidth: "560px" }}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div className="brand-icon-wrapper" style={{ width: "36px", height: "36px" }}>
              <TrophyIcon size={20} />
            </div>
            <div>
              <h2>{getT("gameOverTitle", {}, "Round Complete!")}</h2>
              <span style={{ fontSize: "0.82rem", color: "var(--accent)", fontWeight: 700 }}>
                {course.name}
              </span>
            </div>
          </div>
        </div>

        <div className="modal-body">
          {/* Winner Banner */}
          {winner && (
            <div
              style={{
                textAlign: "center",
                padding: "12px",
                background: "linear-gradient(135deg, rgba(255, 107, 0, 0.2), rgba(255, 170, 0, 0.15))",
                border: "1px solid var(--accent)",
                borderRadius: "var(--radius-sm)"
              }}
            >
              <h3 style={{ fontSize: "1.2rem", color: "#fff", fontWeight: 800 }}>
                🏆 {getT("winnerAnnounce", { name: winner.name }, `${winner.name} wins!`)}
              </h3>
              <p style={{ fontSize: "0.9rem", color: "var(--secondary-accent)", marginTop: "4px", fontWeight: 700 }}>
                {formatScoreVsPar(winner.scoreVsPar)} ({winner.totalThrows} {getT("totalThrowsCount", { throws: winner.totalThrows }, "throws")})
              </p>
            </div>
          )}

          {/* Podium (Top 3) */}
          {leaderboard.length >= 2 && (
            <div className="podium-container">
              {/* 2nd Place */}
              {leaderboard[1] && (
                <div className="podium-pillar">
                  <div
                    className="podium-avatar"
                    style={{ backgroundColor: leaderboard[1].color }}
                  >
                    {leaderboard[1].name.charAt(0).toUpperCase()}
                  </div>
                  <div className="podium-name">{leaderboard[1].name}</div>
                  <div className="podium-score">
                    {formatScoreVsPar(leaderboard[1].scoreVsPar)}
                  </div>
                  <div className="podium-stand second">2</div>
                </div>
              )}

              {/* 1st Place */}
              {leaderboard[0] && (
                <div className="podium-pillar">
                  <div
                    className="podium-avatar"
                    style={{ backgroundColor: leaderboard[0].color }}
                  >
                    {leaderboard[0].name.charAt(0).toUpperCase()}
                  </div>
                  <div className="podium-name">{leaderboard[0].name}</div>
                  <div className="podium-score">
                    {formatScoreVsPar(leaderboard[0].scoreVsPar)}
                  </div>
                  <div className="podium-stand first">1</div>
                </div>
              )}

              {/* 3rd Place */}
              {leaderboard[2] && (
                <div className="podium-pillar">
                  <div
                    className="podium-avatar"
                    style={{ backgroundColor: leaderboard[2].color }}
                  >
                    {leaderboard[2].name.charAt(0).toUpperCase()}
                  </div>
                  <div className="podium-name">{leaderboard[2].name}</div>
                  <div className="podium-score">
                    {formatScoreVsPar(leaderboard[2].scoreVsPar)}
                  </div>
                  <div className="podium-stand third">3</div>
                </div>
              )}
            </div>
          )}

          {/* Full Leaderboard List */}
          <div>
            <h4 style={{ fontSize: "0.85rem", textTransform: "uppercase", color: "var(--muted)", letterSpacing: "0.04em", marginBottom: "8px" }}>
              {getT("podiumTitle", {}, "Final Standings")}
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {leaderboard.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    background: "var(--row-bg)",
                    border: "1px solid var(--card-border)",
                    borderRadius: "8px"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontWeight: 800, width: "24px", color: "var(--muted)", fontSize: "0.85rem" }}>
                      {p.isTied ? `T${p.rank}` : `${p.rank}.`}
                    </span>
                    <span
                      className="swatch-dot mini"
                      style={{ backgroundColor: p.color }}
                    />
                    <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                      {p.name}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                      {p.totalThrows} {getT("totalThrowsCount", { throws: p.totalThrows }, "throws")}
                    </span>
                    <span
                      style={{
                        fontFamily: "Outfit, sans-serif",
                        fontWeight: 800,
                        fontSize: "1.05rem",
                        color:
                          p.scoreVsPar < 0
                            ? "var(--good)"
                            : p.scoreVsPar > 0
                            ? "var(--danger)"
                            : "var(--text)"
                      }}
                    >
                      {formatScoreVsPar(p.scoreVsPar)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cumulative Stats Grid */}
          <div>
            <h4 style={{ fontSize: "0.85rem", textTransform: "uppercase", color: "var(--muted)", letterSpacing: "0.04em", marginBottom: "8px" }}>
              {getT("statsTitle", {}, "Round Statistics")} ({winner?.name})
            </h4>
            {winner && (
              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-ace)" }}>{winner.aces}</div>
                  <div className="stat-box-label">{getT("statAces", {}, "Aces")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-birdie)" }}>{winner.birdies}</div>
                  <div className="stat-box-label">{getT("statBirdies", {}, "Birdies")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-par)" }}>{winner.pars}</div>
                  <div className="stat-box-label">{getT("statPars", {}, "Pars")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-bogey)" }}>{winner.bogeys}</div>
                  <div className="stat-box-label">{getT("statBogeys", {}, "Bogeys")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-double)" }}>{winner.doubleBogeys + winner.triplePlus}</div>
                  <div className="stat-box-label">{getT("statDoublePlus", {}, "Double+")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--accent)" }}>{winner.totalThrows}</div>
                  <div className="stat-box-label">Throws</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-actions" style={{ flexDirection: "column", gap: "8px" }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%" }}
            onClick={handleShare}
          >
            📋 {copyFeedback ? getT("copiedToClipboard", {}, "Copied to clipboard!") : getT("shareScorecardBtn", {}, "Share Scorecard")}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={onNewGame}
          >
            🔄 {getT("newGameBtn", {}, "New Round")}
          </button>
        </div>
      </div>
    </div>
  );
}
