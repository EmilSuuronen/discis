import React from "react";
import { formatScoreVsPar, getScoreType } from "../../utils/discGolfLogic";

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
  const totalCoursePar = holes.reduce((acc, h) => acc + (h.par || 3), 0);

  const is18Holes = holeCount === 18;
  const front9Holes = holes.slice(0, 9);
  const back9Holes = holes.slice(9, 18);
  const parOut = front9Holes.reduce((acc, h) => acc + (h.par || 3), 0);
  const parIn = back9Holes.reduce((acc, h) => acc + (h.par || 3), 0);

  const getCellScore = (player, holeIdx) => {
    const score = player.scores ? player.scores[holeIdx] : null;
    if (typeof score !== "number" || isNaN(score) || score <= 0) {
      return "-";
    }
    return score;
  };

  const getCellStyle = (player, holeIdx) => {
    const score = player.scores ? player.scores[holeIdx] : null;
    const hole = holes[holeIdx];
    if (typeof score !== "number" || isNaN(score) || score <= 0 || !hole) {
      return {};
    }
    const scoreType = getScoreType(score, hole.par || 3);
    if (!scoreType) return {};
    return {
      backgroundColor: scoreType.bg,
      color: scoreType.color,
      fontWeight: 800
    };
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

  const calculateTotalVsPar = (player) => {
    if (!player.scores) return "-";
    let totalThrows = 0;
    let totalPar = 0;
    let count = 0;
    holes.forEach((h, idx) => {
      const s = player.scores[idx];
      if (typeof s === "number" && s > 0) {
        totalThrows += s;
        totalPar += h.par || 3;
        count++;
      }
    });
    if (count === 0) return "-";
    return formatScoreVsPar(totalThrows - totalPar);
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
            <h2>📊 {getT("savedGameMatrixTitle", {}, "Round Scorecard Matrix")}</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              {course.name || "Disc Golf Course"} ({holeCount} holes, Par {totalCoursePar})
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
                  <th className="scorecard-total-col">+/-</th>
                </tr>
                {/* Par Row */}
                <tr style={{ background: "var(--card)", fontWeight: 700, color: "var(--muted)", fontSize: "0.8rem" }}>
                  <td style={{ textAlign: "left", paddingLeft: "12px" }}>Par</td>
                  {holes.map((h, idx) => (
                    <td key={idx}>{h.par || 3}</td>
                  ))}
                  {is18Holes && (
                    <>
                      <td>{parOut}</td>
                      <td>{parIn}</td>
                    </>
                  )}
                  <td className="scorecard-total-col">{totalCoursePar}</td>
                  <td className="scorecard-total-col">E</td>
                </tr>
              </thead>
              <tbody>
                {players.map((player, pIdx) => {
                  const totalThrows = calculateSubtotal(player, 0, holeCount);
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
                        const cellStyle = getCellStyle(player, hIdx);

                        return (
                          <td key={hIdx} style={cellStyle}>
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

                      <td className="scorecard-total-col">{totalThrows}</td>
                      <td
                        className="scorecard-total-col"
                        style={{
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
