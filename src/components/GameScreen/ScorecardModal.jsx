import React from "react";
import { formatScoreVsPar, getScoreType } from "../../utils/discGolfLogic";

export default function ScorecardModal({
  isOpen,
  onClose,
  course,
  players,
  currentHoleIndex,
  onJumpToHole,
  t
}) {
  if (!isOpen || !course || !players) return null;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const holeCount = holes.length;

  const totalCoursePar = holes.reduce((acc, h) => acc + h.par, 0);

  // Split holes into Front 9 and Back 9 if 18 holes
  const is18Holes = holeCount === 18;
  const front9Holes = holes.slice(0, 9);
  const back9Holes = holes.slice(9, 18);
  const parOut = front9Holes.reduce((acc, h) => acc + h.par, 0);
  const parIn = back9Holes.reduce((acc, h) => acc + h.par, 0);

  const getCellScore = (player, holeIdx) => {
    const score = player.scores[holeIdx];
    if (typeof score !== "number" || isNaN(score) || score <= 0) {
      return "-";
    }
    return score;
  };

  const getCellStyle = (player, holeIdx) => {
    const score = player.scores[holeIdx];
    const hole = holes[holeIdx];
    if (typeof score !== "number" || isNaN(score) || score <= 0 || !hole) {
      return {};
    }
    const scoreType = getScoreType(score, hole.par);
    if (!scoreType) return {};
    return {
      backgroundColor: scoreType.bg,
      color: scoreType.color,
      fontWeight: 800
    };
  };

  const calculateSubtotal = (player, startIdx, endIdx) => {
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
    let totalThrows = 0;
    let totalPar = 0;
    let count = 0;
    holes.forEach((h, idx) => {
      const s = player.scores[idx];
      if (typeof s === "number" && s > 0) {
        totalThrows += s;
        totalPar += h.par;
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
            <h2>📊 {getT("scorecardTitle", {}, "Full Scorecard")}</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              {course.name} ({holeCount} {getT("holesCount", { count: holeCount }, "holes")}, Par {totalCoursePar})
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
          <p style={{ fontSize: "0.78rem", color: "var(--muted)", marginBottom: "10px" }}>
            💡 {getT("jumpToHoleTip", {}, "Tap any hole number to jump directly to that hole.")}
          </p>

          <div className="scorecard-table-wrapper">
            <table className="scorecard-table">
              <thead>
                <tr>
                  <th style={{ minWidth: "100px", textAlign: "left", paddingLeft: "12px" }}>
                    {getT("playersTitle", {}, "Player")}
                  </th>
                  {holes.map((h, idx) => (
                    <th
                      key={idx}
                      className={`scorecard-cell-interactive ${currentHoleIndex === idx ? "active-hole" : ""}`}
                      onClick={() => {
                        onJumpToHole(idx);
                        onClose();
                      }}
                      title={`Jump to Hole ${h.number}`}
                      style={{ cursor: "pointer", color: currentHoleIndex === idx ? "var(--accent)" : "inherit" }}
                    >
                      {h.number}
                    </th>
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
                    <td key={idx}>{h.par}</td>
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
                        const cellStyle = getCellStyle(player, hIdx);
                        const isCurrentHole = currentHoleIndex === hIdx;

                        return (
                          <td
                            key={hIdx}
                            className={`scorecard-cell-interactive ${isCurrentHole ? "active-hole" : ""}`}
                            style={cellStyle}
                            onClick={() => {
                              onJumpToHole(hIdx);
                              onClose();
                            }}
                          >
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
