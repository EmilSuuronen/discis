import React, { useState } from "react";
import {
  calculateLeaderboard,
  formatScoreVsPar,
  formatHoleScore
} from "../../utils/discGolfLogic";
import { TrophyIcon } from "../icons/Icons";

export default function EndGameModal({
  isOpen,
  course,
  players,
  scoreMode = "relative",
  onNewGame,
  t
}) {
  const [copyFeedback, setCopyFeedback] = useState(false);

  if (!isOpen || !course || !players) return null;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const isRelative = scoreMode === "relative";
  const hasParTotal = typeof course.parTotal === "number" && course.parTotal > 0;
  const leaderboard = calculateLeaderboard(players, holes, course.parTotal, scoreMode);
  const winner = leaderboard[0];

  const handleShare = () => {
    try {
      let text = `Discis - Disc Golf Round Summary\n`;
      text += `Course: ${course.name} (${holes.length} holes${hasParTotal ? `, Par ${course.parTotal}` : ""})\n\n`;
      text += `Leaderboard:\n`;

      leaderboard.forEach((p) => {
        const placeStr = p.isTied ? `T${p.rank}` : `${p.rank}.`;
        const vsParStr = p.scoreVsPar !== null ? ` (${formatScoreVsPar(p.scoreVsPar)})` : "";
        if (isRelative) {
          text += `${placeStr} ${p.name}: ${formatScoreVsPar(p.scoreVsPar)}\n`;
        } else {
          text += `${placeStr} ${p.name}: ${p.totalThrows} throws${vsParStr}\n`;
        }
      });

      text += `\nTracked with Discis - Disc Golf Scorecard`;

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
            <div className="brand-icon-wrapper" style={{ width: "32px", height: "32px" }}>
              <TrophyIcon size={18} />
            </div>
            <div>
              <h2>{getT("gameOverTitle", {}, "Round Complete")}</h2>
              <span style={{ fontSize: "0.82rem", color: "var(--muted)", fontWeight: 600 }}>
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
                background: "var(--row-bg)",
                border: "1px solid var(--card-border)",
                borderRadius: "var(--radius-sm)"
              }}
            >
              <h3 style={{ fontSize: "1.15rem", color: "var(--text)", fontWeight: 800 }}>
                {getT("winnerAnnounce", { name: winner.name }, `${winner.name} wins!`)}
              </h3>
              <p style={{ fontSize: "1.05rem", color: "var(--accent)", marginTop: "4px", fontWeight: 800 }}>
                {isRelative ? (
                  winner.scoreVsPar !== null ? (
                    <span
                      style={{
                        color:
                          winner.scoreVsPar < 0
                            ? "var(--good)"
                            : winner.scoreVsPar > 0
                            ? "var(--danger)"
                            : "var(--text)"
                      }}
                    >
                      {formatScoreVsPar(winner.scoreVsPar)}
                    </span>
                  ) : "-"
                ) : (
                  <>
                    {getT("totalThrowsCount", { throws: winner.totalThrows }, `${winner.totalThrows} throws`)}
                    {hasParTotal && winner.scoreVsPar !== null && ` (${formatScoreVsPar(winner.scoreVsPar)})`}
                  </>
                )}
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
                    {isRelative
                      ? formatScoreVsPar(leaderboard[1].scoreVsPar)
                      : hasParTotal && leaderboard[1].scoreVsPar !== null
                      ? formatScoreVsPar(leaderboard[1].scoreVsPar)
                      : `${leaderboard[1].totalThrows}`}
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
                    {isRelative
                      ? formatScoreVsPar(leaderboard[0].scoreVsPar)
                      : hasParTotal && leaderboard[0].scoreVsPar !== null
                      ? formatScoreVsPar(leaderboard[0].scoreVsPar)
                      : `${leaderboard[0].totalThrows}`}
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
                    {isRelative
                      ? formatScoreVsPar(leaderboard[2].scoreVsPar)
                      : hasParTotal && leaderboard[2].scoreVsPar !== null
                      ? formatScoreVsPar(leaderboard[2].scoreVsPar)
                      : `${leaderboard[2].totalThrows}`}
                  </div>
                  <div className="podium-stand third">3</div>
                </div>
              )}
            </div>
          )}

          {/* Full Leaderboard List */}
          <div>
            <h4 style={{ fontSize: "0.82rem", textTransform: "uppercase", color: "var(--muted)", letterSpacing: "0.04em", marginBottom: "8px" }}>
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
                    <span style={{ fontWeight: 700, fontSize: "0.92rem" }}>
                      {p.name}
                    </span>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    {!isRelative && (
                      <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                        {getT("totalThrowsCount", { throws: p.totalThrows }, `${p.totalThrows} throws`)}
                      </span>
                    )}
                    {p.scoreVsPar !== null && (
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
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cumulative Stats Grid */}
          <div>
            <h4 style={{ fontSize: "0.82rem", textTransform: "uppercase", color: "var(--muted)", letterSpacing: "0.04em", marginBottom: "8px" }}>
              {getT("statsTitle", {}, "Round Statistics")} ({winner?.name})
            </h4>
            {winner && (
              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--accent)" }}>
                    {isRelative ? formatScoreVsPar(winner.scoreVsPar) : winner.totalThrows}
                  </div>
                  <div className="stat-box-label">
                    {isRelative ? getT("scoreModeRelative", {}, "Round Score") : getT("statTotalThrows", {}, "Total Throws")}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--text)" }}>{winner.completedHoles}</div>
                  <div className="stat-box-label">{getT("holesCount", { count: winner.completedHoles }, "Holes")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--good)" }}>
                    {winner.lowestThrow !== null ? formatHoleScore(winner.lowestThrow, scoreMode) : "-"}
                  </div>
                  <div className="stat-box-label">{getT("statBestHole", {}, "Best Hole")}</div>
                </div>
                <div className="stat-box">
                  <div className="stat-box-value" style={{ color: "var(--color-ace)" }}>{winner.aces}</div>
                  <div className="stat-box-label">{getT("statAces", {}, "Aces (Hole-in-1)")}</div>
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
            {copyFeedback ? getT("copiedToClipboard", {}, "Copied to clipboard!") : getT("shareScorecardBtn", {}, "Share Scorecard")}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            style={{ width: "100%" }}
            onClick={onNewGame}
          >
            {getT("newGameBtn", {}, "New Round")}
          </button>
        </div>
      </div>
    </div>
  );
}
