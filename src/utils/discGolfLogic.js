import { SCORE_TYPES } from "../constants/gameConstants";

/**
 * Creates default hole list for a course
 * @param {number} count Number of holes (default 18)
 * @param {number} defaultPar Default par per hole (default 3)
 * @param {Array} customPars Optional array of pars
 */
export function createDefaultHoles(count = 18, defaultPar = 3, customPars = null) {
  const holes = [];
  for (let i = 1; i <= count; i++) {
    const par = customPars && customPars[i - 1] ? customPars[i - 1] : defaultPar;
    holes.push({
      number: i,
      par: Math.max(2, Math.min(6, parseInt(par, 10) || defaultPar)),
      distanceMeters: null,
      distanceFeet: null
    });
  }
  return holes;
}

/**
 * Calculate detailed statistics for a player
 */
export function calculatePlayerStats(player, courseHoles) {
  if (!player || !Array.isArray(player.scores)) {
    return {
      totalThrows: 0,
      scoreVsPar: 0,
      completedHoles: 0,
      aces: 0,
      eagles: 0,
      birdies: 0,
      pars: 0,
      bogeys: 0,
      doubleBogeys: 0,
      triplePlus: 0
    };
  }

  let totalThrows = 0;
  let totalParCompleted = 0;
  let completedHoles = 0;
  let aces = 0;
  let eagles = 0;
  let birdies = 0;
  let pars = 0;
  let bogeys = 0;
  let doubleBogeys = 0;
  let triplePlus = 0;

  courseHoles.forEach((hole, idx) => {
    const score = player.scores[idx];
    if (typeof score === "number" && !isNaN(score) && score > 0) {
      totalThrows += score;
      totalParCompleted += hole.par;
      completedHoles++;

      const diff = score - hole.par;

      if (score === 1) {
        aces++;
      } else if (diff <= -2) {
        eagles++;
      } else if (diff === -1) {
        birdies++;
      } else if (diff === 0) {
        pars++;
      } else if (diff === 1) {
        bogeys++;
      } else if (diff === 2) {
        doubleBogeys++;
      } else if (diff >= 3) {
        triplePlus++;
      }
    }
  });

  const scoreVsPar = totalThrows - totalParCompleted;

  return {
    totalThrows,
    scoreVsPar,
    completedHoles,
    aces,
    eagles,
    birdies,
    pars,
    bogeys,
    doubleBogeys,
    triplePlus
  };
}

/**
 * Format score relative to par (e.g. -3, E, +2)
 */
export function formatScoreVsPar(scoreVsPar) {
  if (scoreVsPar === 0) return "E";
  if (scoreVsPar > 0) return `+${scoreVsPar}`;
  return `${scoreVsPar}`;
}

/**
 * Get score type information for a given score & par
 */
export function getScoreType(score, par) {
  if (typeof score !== "number" || isNaN(score) || score <= 0) {
    return null;
  }
  if (score === 1) return SCORE_TYPES.ACE;
  const diff = score - par;
  if (diff <= -2) return SCORE_TYPES.EAGLE;
  if (diff === -1) return SCORE_TYPES.BIRDIE;
  if (diff === 0) return SCORE_TYPES.PAR;
  if (diff === 1) return SCORE_TYPES.BOGEY;
  if (diff === 2) return SCORE_TYPES.DOUBLE_BOGEY;
  return SCORE_TYPES.TRIPLE_PLUS;
}

/**
 * Get leaderboards / rankings for all players
 */
export function calculateLeaderboard(players, courseHoles) {
  const evaluated = players.map((player, index) => {
    const stats = calculatePlayerStats(player, courseHoles);
    return {
      playerIndex: index,
      name: player.name,
      color: player.color,
      ...stats
    };
  });

  // Sort by scoreVsPar ascending (lowest score wins), then totalThrows
  evaluated.sort((a, b) => {
    if (a.completedHoles !== b.completedHoles) {
      return b.completedHoles - a.completedHoles;
    }
    if (a.scoreVsPar !== b.scoreVsPar) {
      return a.scoreVsPar - b.scoreVsPar;
    }
    return a.totalThrows - b.totalThrows;
  });

  // Assign rankings with ties (e.g. 1st, T2, T2, 4th)
  let currentRank = 1;
  const ranked = evaluated.map((p, i, arr) => {
    if (
      i > 0 &&
      p.scoreVsPar === arr[i - 1].scoreVsPar &&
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
