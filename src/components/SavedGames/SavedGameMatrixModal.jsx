import React from "react";
import { formatScoreVsPar } from "../../utils/discGolfLogic";

export default function SavedGameMatrixModal({
  isOpen,
  onClose,
  gameData,
  t
}) {
  if (!isOpen || !gameData) return null;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const course = gameData.course || {};
  const holes = course.holes || [];
  const players = gameData.players || [];
  const holeCount = holes.length;
  const hasParTotal = typeof course.parTotal === "number" && course.parTotal > 0;

  const is18Holes = holeCount === 18;

  const getCellScore = (player, holeIdx) => {
    const score = player.scores ? player.scores[holeIdx] : null;
    if (typeof score !== "number" || isNaN(score) || score <= 0) {
      return "-";
    }
    return score;
  };

  const calculateSubtotal = (player, startIdx, endIdx) => {
    if (!player.scores) return "-";
    let sum = 0;
    let hasAny = false;
    for (let i = startIdx; i < endIdx; i++) {
      const s = player.scores[i];
      if (typeof s === "number" && s > 0) {
        sum += s;
        hasAny = true;
      }
    }
    return hasAny ? sum : "-";
  };

  const calculateTotalThrows = (player) => {
    return calculateSubtotal(player, 0, holeCount);
  };

  const calculateTotalVsPar = (player) => {
    if (!hasParTotal) return "-";
    const total = calculateTotalThrows(player);
    if (typeof total !== "number") return "-";
    return formatScoreVsPar(total - course.parTotal);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: "680px" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div>
            <h2>{getT("savedGameMatrixTitle", {}, "Round Scorecard")}</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              {course.name || "Disc Golf Course"} ({getT("holesCount", { count: holeCount }, `${holeCount} holes`)}
              {hasParTotal ? `, Par ${course.parTotal}` : ""})
            </span>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            &times;
          </button>
        </div>

        <div className="modal-body" style={{ padding: "14px" }}>
          <div className="scorecard-table-wrapper">
            <table className="scorecard-table">
              <thead>
                <tr>
                  <th style={{ minWidth: "100px", textAlign: "left", paddingLeft: "12px" }}>
                    {getT("playersTitle", {}, "Player")}
                  </th>
                  {holes.map((h, idx) => (
                    <th key={idx}>{h.number || idx + 1}</th>
                  ))}
                  {is18Holes && (
                    <>
                      <th style={{ background: "var(--btn-subtle)", color: "var(--text)" }}>OUT</th>
                      <th style={{ background: "var(--btn-subtle)", color: "var(--text)" }}>IN</th>
                    </>
                  )}
                  <th className="scorecard-total-col">TOT</th>
                  {hasParTotal && <th className="scorecard-total-col">+/-</th>}
                </tr>
              </thead>
              <tbody>
                {players.map((player, pIdx) => {
                  const totalThrows = calculateTotalThrows(player);
                  const totalVsPar = calculateTotalVsPar(player);

                  return (
                    <tr key={pIdx}>
                      <td className="scorecard-player-name-cell">
                        <span
                          className="swatch-dot mini"
                          style={{ backgroundColor: player.color }}
                        />
                        <span style={{ maxWidth: "80px", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {player.name}
                        </span>
                      </td>

                      {holes.map((h, hIdx) => {
                        const cellScore = getCellScore(player, hIdx);

                        return (
                          <td key={hIdx}>
                            {cellScore}
                          </td>
                        );
                      })}

                      {is18Holes && (
                        <>
                          <td style={{ background: "var(--row-bg)", fontWeight: 700 }}>
                            {calculateSubtotal(player, 0, 9)}
                          </td>
                          <td style={{ background: "var(--row-bg)", fontWeight: 700 }}>
                            {calculateSubtotal(player, 9, 18)}
                          </td>
                        </>
                      )}

                      <td className="scorecard-total-col" style={{ fontWeight: 800 }}>
                        {totalThrows}
                      </td>
                      {hasParTotal && (
                        <td
                          className="scorecard-total-col"
                          style={{
                            fontWeight: 800,
                            color:
                              typeof totalVsPar === "string" && totalVsPar.startsWith("-")
                                ? "var(--good)"
                                : typeof totalVsPar === "string" && totalVsPar.startsWith("+")
                                ? "var(--danger)"
                                : "inherit"
                          }}
                        >
                          {totalVsPar}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {getT("closeBtn", {}, "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
