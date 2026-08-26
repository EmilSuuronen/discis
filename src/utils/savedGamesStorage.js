import { SAVED_GAMES_KEY } from "../constants/gameConstants";

/**
 * Retrieve all saved games from localStorage
 */
export function getSavedGames() {
  try {
    const raw = localStorage.getItem(SAVED_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error("Failed to read saved games from localStorage:", err);
    return [];
  }
}

/**
 * Save or update a game in history
 */
export function saveGameToHistory(gameData) {
  try {
    const games = getSavedGames();
    const gameToSave = {
      ...gameData,
      id: gameData.id || `game_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: gameData.timestamp || Date.now()
    };

    const existingIndex = games.findIndex((g) => g.id === gameToSave.id);
    let updated;
    if (existingIndex >= 0) {
      updated = [...games];
      updated[existingIndex] = gameToSave;
    } else {
      updated = [gameToSave, ...games];
    }

    // Keep max 50 games in storage
    if (updated.length > 50) {
      updated = updated.slice(0, 50);
    }

    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to save game to history:", err);
    return getSavedGames();
  }
}

/**
 * Delete a saved game by ID
 */
export function deleteSavedGame(gameId) {
  try {
    const games = getSavedGames();
    const updated = games.filter((g) => g.id !== gameId);
    localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error("Failed to delete saved game:", err);
    return getSavedGames();
  }
}

/**
 * Format game timestamp into localized date/time
 */
export function formatGameDate(timestamp, lang = "en") {
  if (!timestamp) return "";
  try {
    const d = new Date(timestamp);
    const locale = lang === "fi" ? "fi-FI" : lang === "sv" ? "sv-SE" : "en-US";
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (err) {
    return "";
  }
}
