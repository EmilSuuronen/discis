/**
 * Creates default fairway list for a course without fake per-hole pars
 * @param {number} count Number of fairways (default 18)
 */
export function createDefaultHoles(count = 18) {
  const holes = [];
  const validCount = Math.max(1, Math.min(36, parseInt(count, 10) || 18));
  for (let i = 1; i <= validCount; i++) {
    holes.push({
      number: i,
      par: 3,
      distanceMeters: null,
      distanceFeet: null
    });
  }
  return holes;
}

/**
 * Check if a hole score is recorded for a player
 * @param {*} score 
 * @param {string} scoreMode 
 */
export function isScoreRecorded(score, scoreMode = "relative") {
  if (score === null || score === undefined) return false;
  if (scoreMode === "relative") {
    return typeof score === "number" || typeof score === "string";
  }
  return typeof score === "number" && !isNaN(score) && score > 0;
}

/**
 * Get numerical +/- differential relative to par for a recorded score
 * @param {*} score 
 * @param {string} scoreMode 
 * @param {number} holePar 
 */
export function getScoreDiff(score, scoreMode = "relative", holePar = 3) {
  if (!isScoreRecorded(score, scoreMode)) return null;
  const par = typeof holePar === "number" && holePar > 0 ? holePar : 3;

  if (scoreMode === "relative") {
    if (score === "HIO") {
      return 1 - par; // e.g. -2 on par 3
    }
    const num = parseInt(score, 10);
    return isNaN(num) ? 0 : num;
  }

  // Throws mode
  const throws = parseInt(score, 10);
  return isNaN(throws) ? null : throws - par;
}

/**
 * Format a hole score for display
 * @param {*} score 
 * @param {string} scoreMode 
 */
export function formatHoleScore(score, scoreMode = "relative") {
  if (!isScoreRecorded(score, scoreMode)) return "-";

  if (scoreMode === "relative") {
    if (score === "HIO") return "HIO";
    const num = parseInt(score, 10);
    if (isNaN(num)) return "-";
    if (num === 0) return "E";
    if (num > 0) return `+${num}`;
    return `${num}`;
  }

  return `${score}`;
}

/**
 * Get badge/color class for a score
 * @param {*} score 
 * @param {string} scoreMode 
 * @param {number} holePar 
 */
export function getHoleScoreClass(score, scoreMode = "relative", holePar = 3) {
  if (!isScoreRecorded(score, scoreMode)) return "";
  const diff = getScoreDiff(score, scoreMode, holePar);
  if (diff === null) return "";

  if (score === "HIO" || score === 1) return "score-ace";
  if (diff <= -2) return "score-eagle";
  if (diff === -1) return "score-birdie";
  if (diff === 0) return "score-par";
  if (diff === 1) return "score-bogey";
  if (diff === 2) return "score-double-bogey";
  return "score-triple-plus";
}

/**
 * Calculate statistics for a player
 * @param {Object} player Player object with scores array
 * @param {Array} courseHoles Array of holes
 * @param {number|null} courseParTotal Total course par if available
 * @param {string} scoreMode 'relative' (default) or 'throws'
 */
export function calculatePlayerStats(player, courseHoles = [], courseParTotal = null, scoreMode = "relative") {
  if (!player || !Array.isArray(player.scores)) {
    return {
      totalThrows: 0,
      scoreVsPar: null,
      completedHoles: 0,
      aces: 0,
      lowestThrow: null,
      highestThrow: null,
      avgThrowsPerHole: "-"
    };
  }

  let totalThrows = 0;
  let totalRelativeDiff = 0;
  let completedHoles = 0;
  let aces = 0;
  let lowestThrow = null;
  let highestThrow = null;

  courseHoles.forEach((hole, idx) => {
    const score = player.scores[idx];
    if (isScoreRecorded(score, scoreMode)) {
      completedHoles++;
      const holePar = typeof hole?.par === "number" && hole.par > 0 ? hole.par : 3;
      const diff = getScoreDiff(score, scoreMode, holePar);

      if (score === "HIO" || score === 1) {
        aces++;
      }

      if (scoreMode === "relative") {
        totalRelativeDiff += diff;
        const estimatedThrows = score === "HIO" ? 1 : Math.max(1, holePar + diff);
        totalThrows += estimatedThrows;

        if (score === "HIO") {
          lowestThrow = "HIO";
        } else if (lowestThrow === null || (lowestThrow !== "HIO" && diff < lowestThrow)) {
          lowestThrow = diff;
        }

        if (highestThrow === null || (typeof highestThrow === "number" && diff > highestThrow)) {
          highestThrow = diff;
        }
      } else {
        const throws = typeof score === "number" ? score : parseInt(score, 10) || 0;
        totalThrows += throws;
        totalRelativeDiff += diff;

        if (lowestThrow === null || throws < lowestThrow) {
          lowestThrow = throws;
        }
        if (highestThrow === null || throws > highestThrow) {
          highestThrow = throws;
        }
      }
    }
  });

  // Calculate score vs par:
  // In relative mode, it directly equals the sum of user-inputted +/- scores.
  // In throws mode, if courseParTotal exists, it is totalThrows - courseParTotal.
  let scoreVsPar = null;
  if (completedHoles > 0) {
    if (scoreMode === "relative") {
      scoreVsPar = totalRelativeDiff;
    } else if (courseParTotal != null && typeof courseParTotal === "number" && courseParTotal > 0) {
      scoreVsPar = totalThrows - courseParTotal;
    } else {
      scoreVsPar = totalRelativeDiff;
    }
  }

  const avgThrowsPerHole =
    completedHoles > 0 ? (totalThrows / completedHoles).toFixed(1) : "-";

  return {
    totalThrows,
    scoreVsPar,
    completedHoles,
    aces,
    lowestThrow,
    highestThrow,
    avgThrowsPerHole
  };
}

/**
 * Format score relative to par (e.g. -3, E, +2)
 */
export function formatScoreVsPar(scoreVsPar) {
  if (scoreVsPar == null || scoreVsPar === undefined || isNaN(scoreVsPar)) {
    return "";
  }
  if (scoreVsPar === 0) return "E";
  if (scoreVsPar > 0) return `+${scoreVsPar}`;
  return `${scoreVsPar}`;
}

/**
 * Get leaderboards / rankings for all players
 */
export function calculateLeaderboard(players, courseHoles = [], courseParTotal = null, scoreMode = "relative") {
  const evaluated = players.map((player, index) => {
    const stats = calculatePlayerStats(player, courseHoles, courseParTotal, scoreMode);
    return {
      playerIndex: index,
      name: player.name,
      color: player.color,
      ...stats
    };
  });

  // Sort by completed holes descending, then scoreVsPar ascending (or total throws)
  evaluated.sort((a, b) => {
    if (a.completedHoles !== b.completedHoles) {
      return b.completedHoles - a.completedHoles;
    }
    const scoreA = a.scoreVsPar !== null ? a.scoreVsPar : a.totalThrows;
    const scoreB = b.scoreVsPar !== null ? b.scoreVsPar : b.totalThrows;
    return scoreA - scoreB;
  });

  // Assign rankings with ties
  const ranked = evaluated.map((p, i, arr) => {
    const prev = arr[i - 1];
    const prevScore = prev ? (prev.scoreVsPar !== null ? prev.scoreVsPar : prev.totalThrows) : null;
    const currScore = p.scoreVsPar !== null ? p.scoreVsPar : p.totalThrows;

    if (
      i > 0 &&
      currScore === prevScore &&
      p.completedHoles === prev.completedHoles
    ) {
      return { ...p, rank: prev.rank, isTied: true };
    }
    return { ...p, rank: i + 1, isTied: false };
  });

  return ranked;
}

/**
 * Disc Golf Tee Honors Order:
 * On hole 1: original order
 * On hole N > 1: player with best (lowest) score on previous hole throws first.
 * If tied, retain previous hole order.
 */
export function getTeeOrder(players, currentHoleIdx, scoreMode = "relative") {
  if (currentHoleIdx === 0 || !players || players.length === 0) {
    return players.map((_, i) => i);
  }

  const prevHoleIdx = currentHoleIdx - 1;
  const playerScores = players.map((p, idx) => {
    const score = p.scores[prevHoleIdx];
    const diff = isScoreRecorded(score, scoreMode)
      ? (score === "HIO" ? -2 : typeof score === "number" ? score : 0)
      : 999;
    return {
      originalIndex: idx,
      score: diff
    };
  });

  // Stable sort by previous hole score
  playerScores.sort((a, b) => a.score - b.score);
  return playerScores.map((p) => p.originalIndex);
}

/**
 * Shuffle array helper
 */
export function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
