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
      distanceMeters: null,
      distanceFeet: null
    });
  }
  return holes;
}

/**
 * Calculate statistics for a player
 * @param {Object} player Player object with scores array
 * @param {Array} courseHoles Array of holes
 * @param {number|null} courseParTotal Total course par if available
 */
export function calculatePlayerStats(player, courseHoles = [], courseParTotal = null) {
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
  let completedHoles = 0;
  let aces = 0;
  let lowestThrow = null;
  let highestThrow = null;

  courseHoles.forEach((_, idx) => {
    const score = player.scores[idx];
    if (typeof score === "number" && !isNaN(score) && score > 0) {
      totalThrows += score;
      completedHoles++;

      if (score === 1) {
        aces++;
      }
      if (lowestThrow === null || score < lowestThrow) {
        lowestThrow = score;
      }
      if (highestThrow === null || score > highestThrow) {
        highestThrow = score;
      }
    }
  });

  const isFullRound = courseHoles.length > 0 && completedHoles === courseHoles.length;
  let scoreVsPar = null;
  if (courseParTotal != null && typeof courseParTotal === "number" && courseParTotal > 0) {
    if (isFullRound || completedHoles > 0) {
      scoreVsPar = totalThrows - courseParTotal;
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
export function calculateLeaderboard(players, courseHoles = [], courseParTotal = null) {
  const evaluated = players.map((player, index) => {
    const stats = calculatePlayerStats(player, courseHoles, courseParTotal);
    return {
      playerIndex: index,
      name: player.name,
      color: player.color,
      ...stats
    };
  });

  // Sort by completed holes descending, then total throws ascending (lowest throws wins)
  evaluated.sort((a, b) => {
    if (a.completedHoles !== b.completedHoles) {
      return b.completedHoles - a.completedHoles;
    }
    return a.totalThrows - b.totalThrows;
  });

  // Assign rankings with ties
  const ranked = evaluated.map((p, i, arr) => {
    if (
      i > 0 &&
      p.totalThrows === arr[i - 1].totalThrows &&
      p.completedHoles === arr[i - 1].completedHoles
    ) {
      return { ...p, rank: arr[i - 1].rank, isTied: true };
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
export function getTeeOrder(players, currentHoleIdx) {
  if (currentHoleIdx === 0 || !players || players.length === 0) {
    return players.map((_, i) => i);
  }

  const prevHoleIdx = currentHoleIdx - 1;
  const playerScores = players.map((p, idx) => ({
    originalIndex: idx,
    score: typeof p.scores[prevHoleIdx] === "number" ? p.scores[prevHoleIdx] : 999
  }));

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
