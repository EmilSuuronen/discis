import React from "react";
import {
  formatScoreVsPar,
  formatHoleScore,
  getHoleScoreClass,
  getScoreDiff,
  isScoreRecorded
} from "../../utils/discGolfLogic";

export default function ScorecardModal({
  isOpen,
  onClose,
  course,
  players,
  currentHoleIndex,
  scoreMode = "relative",
  onJumpToHole,
  t
}) {
  if (!isOpen || !course || !players) return null;

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);
  const holes = course.holes || [];
  const holeCount = holes.length;
  const isRelative = scoreMode === "relative";
  const hasParTotal = typeof course.parTotal === "number" && course.parTotal > 0;

  // Split holes into Front 9 and Back 9 if 18 holes
  const is18Holes = holeCount === 18;

  const calculateSubtotal = (player, startIdx, endIdx) => {
    let diffSum = 0;
    let throwsSum = 0;
    let hasAny = false;

    for (let i = startIdx; i < endIdx; i++) {
      const s = player.scores[i];
      if (isScoreRecorded(s, scoreMode)) {
        hasAny = true;
        const hPar = typeof holes[i]?.par === "number" && holes[i].par > 0 ? holes[i].par : 3;
        const diff = getScoreDiff(s, scoreMode, hPar);
        diffSum += diff;

        if (scoreMode === "relative") {
          throwsSum += s === "HIO" ? 1 : Math.max(1, hPar + diff);
        } else {
          throwsSum += typeof s === "number" ? s : parseInt(s, 10) || 0;
        }
      }
    }

    if (!hasAny) return "-";
    if (isRelative) {
      return formatScoreVsPar(diffSum);
    }
    return throwsSum;
  };

  const calculateTotal = (player) => {
    return calculateSubtotal(player, 0, holeCount);
  };

  const calculateTotalVsPar = (player) => {
    if (isRelative) return calculateTotal(player);
    if (!hasParTotal) return "-";
    const total = calculateTotal(player);
    if (typeof total !== "number") return "-";
    return formatScoreVsPar(total - course.parTotal);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: "700px" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div>
            <h2>{getT("scorecardTitle", {}, "Scorecard")}</h2>
            <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
              {course.name} ({getT("holesCount", { count: holeCount }, `${holeCount} holes`)}
              {isRelative ? ` • ${getT("scoreModeRelative", {}, "+/- Par")}` : hasParTotal ? `, Par ${course.parTotal}` : ""})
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
            {getT("jumpToHoleTip", {}, "Tap any hole number to jump directly to that hole.")}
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
                  <th className="scorecard-total-col">
                    {isRelative ? "+/-" : "TOT"}
                  </th>
                  {!isRelative && hasParTotal && <th className="scorecard-total-col">+/-</th>}
                </tr>
              </thead>
              <tbody>
                {players.map((player, pIdx) => {
                  const totalScore = calculateTotal(player);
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
                        const s = player.scores[hIdx];
                        const cellScore = formatHoleScore(s, scoreMode);
                        const isCurrentHole = currentHoleIndex === hIdx;
                        const scoreClass = getHoleScoreClass(s, scoreMode, h.par || 3);

                        return (
                          <td
                            key={hIdx}
                            className={`scorecard-cell-interactive ${scoreClass} ${isCurrentHole ? "active-hole" : ""}`}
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

                      <td
                        className="scorecard-total-col"
                        style={{
                          fontWeight: 800,
                          color:
                            typeof totalScore === "string" && totalScore.startsWith("-")
                              ? "var(--good)"
                              : typeof totalScore === "string" && totalScore.startsWith("+")
                              ? "var(--danger)"
                              : "inherit"
                        }}
                      >
                        {totalScore}
                      </td>

                      {!isRelative && hasParTotal && (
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
