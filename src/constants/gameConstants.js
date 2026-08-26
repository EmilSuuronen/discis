// Player Avatar / Marker Palette
export const PLAYER_COLORS = [
  "#ff6b00", // Flame Orange (Brand Accent)
  "#3b82f6", // Electric Blue
  "#10b981", // Emerald Green
  "#ec4899", // Rose Pink
  "#8b5cf6", // Purple
  "#06b6d4", // Cyan
  "#eab308", // Amber Yellow
  "#f43f5e", // Crimson Red
  "#14b8a6", // Teal
  "#a855f7"  // Violet
];

export const getRandomPlayerColor = (exclude = []) => {
  const available = PLAYER_COLORS.filter((c) => !exclude.includes(c));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  return PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)];
};

export const LOCAL_STORAGE_KEY = "discis_active_game";
export const SAVED_GAMES_KEY = "discis_saved_games";
export const THEME_STORAGE_KEY = "discis_theme";
export const LANG_STORAGE_KEY = "discis_language";
export const UNIT_STORAGE_KEY = "discis_unit";
export const SCORE_MODE_STORAGE_KEY = "discis_default_score_mode";
export const CUSTOM_COURSES_KEY = "discis_custom_courses";
export const RECENT_PLAYERS_KEY = "discis_recent_players";
export const API_CACHE_KEY_PREFIX = "discis_api_cache_";

// Score Keeping Modes
export const SCORE_MODES = {
  RELATIVE: "relative", // Default: Quick Relative to Par (HIO, -2, -1, E, +1, +2, +3, Custom)
  THROWS: "throws"      // Classic: Total Throws (1..8)
};

// Theme Background Colors for Status Bar / PWA matching
export const THEME_BG_COLORS = {
  default: "#120c09",
  flame: "#120c09",
  forest: "#0d1510",
  ocean: "#09101a",
  blackout: "#080808",
  cyber: "#0e0917"
};

// Theme Definitions with Dark Orange as Default
export const THEME_CONFIGS = [
  {
    id: "default",
    nameKey: "themeDarkOrange",
    descKey: "themeDarkOrangeDesc",
    swatches: ["#120c09", "#211612", "#ff6b00", "#ffa347", "#ff4500"]
  },
  {
    id: "forest",
    nameKey: "themeForest",
    descKey: "themeForestDesc",
    swatches: ["#0f1712", "#1b2920", "#10b981", "#34d399", "#059669"]
  },
  {
    id: "ocean",
    nameKey: "themeOcean",
    descKey: "themeOceanDesc",
    swatches: ["#0a111a", "#142030", "#3877d3", "#60a5fa", "#2563eb"]
  },
  {
    id: "blackout",
    nameKey: "themeBlackout",
    descKey: "themeBlackoutDesc",
    swatches: ["#080808", "#161616", "#ff2a2a", "#a3a3a3", "#ffffff"]
  },
  {
    id: "cyber",
    nameKey: "themeCyber",
    descKey: "themeCyberDesc",
    swatches: ["#110c1c", "#1f1633", "#a855f7", "#38bdf8", "#f43f5e"]
  }
];

// Relative score button configurations for keypad
export const RELATIVE_SCORE_BUTTONS = [
  { id: "hio", val: "HIO", diff: -2, isAce: true, labelKey: "scoreHio", badge: "★", className: "key-hio" },
  { id: "eagle", val: -2, diff: -2, labelKey: "scoreEagle", badge: "-2", className: "key-eagle" },
  { id: "birdie", val: -1, diff: -1, labelKey: "scoreBirdie", badge: "-1", className: "key-birdie" },
  { id: "par", val: 0, diff: 0, labelKey: "scorePar", badge: "E", className: "key-par" },
  { id: "bogey", val: 1, diff: 1, labelKey: "scoreBogey", badge: "+1", className: "key-bogey" },
  { id: "doubleBogey", val: 2, diff: 2, labelKey: "scoreDoubleBogey", badge: "+2", className: "key-double-bogey" },
  { id: "tripleBogey", val: 3, diff: 3, labelKey: "scoreTripleBogey", badge: "+3", className: "key-triple-bogey" },
  { id: "custom", val: "CUSTOM", isCustom: true, labelKey: "scoreCustom", badge: "+4", className: "key-custom-btn" }
];

// Custom 3x3 Grid values for +4 to +12
export const CUSTOM_SCORE_GRID_VALUES = [
  [4, 5, 6],
  [7, 8, 9],
  [10, 11, 12]
];

// Score definitions relative to Par
export const SCORE_TYPES = {
  ACE: { diff: -2, label: "Ace (Hole in 1)", shortLabel: "Ace", color: "#ec4899", bg: "rgba(236,72,153,0.18)" },
  EAGLE: { diff: -2, label: "Eagle (-2)", shortLabel: "-2 Eagle", color: "#06b6d4", bg: "rgba(6,182,212,0.18)" },
  BIRDIE: { diff: -1, label: "Birdie (-1)", shortLabel: "-1 Birdie", color: "#10b981", bg: "rgba(16,185,129,0.18)" },
  PAR: { diff: 0, label: "Par (E)", shortLabel: "Par", color: "#ffffff", bg: "rgba(255,255,255,0.12)" },
  BOGEY: { diff: 1, label: "Bogey (+1)", shortLabel: "+1 Bogey", color: "#f97316", bg: "rgba(249,115,22,0.18)" },
  DOUBLE_BOGEY: { diff: 2, label: "Double Bogey (+2)", shortLabel: "+2 Double", color: "#ef4444", bg: "rgba(239,68,68,0.18)" },
  TRIPLE_PLUS: { diff: 3, label: "Triple+ (+3)", shortLabel: "+3 Triple+", color: "#dc2626", bg: "rgba(220,38,38,0.18)" }
};

// Fallback curated courses for instant offline play without network
export const DEFAULT_FALLBACK_COURSES = [
  {
    id: "crs_custom_standard_18",
    name: "Standard 18 Holes",
    locality: "Universal Layout",
    country_code: "INT",
    holes: 18,
    operational_status: "open",
    confidence_score: 1.0,
    verification_strength: "strong",
    primary_layout: {
      name: "Main 18",
      holes: 18,
      par_total: 54,
      length_meters: 1650
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true,
      beginner_friendliness_score: 4
    }
  },
  {
    id: "crs_custom_standard_9",
    name: "Quick 9 Holes",
    locality: "Sprint Layout",
    country_code: "INT",
    holes: 9,
    operational_status: "open",
    confidence_score: 1.0,
    verification_strength: "strong",
    primary_layout: {
      name: "Short 9",
      holes: 9,
      par_total: 27,
      length_meters: 820
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true
    }
  },
  {
    id: "crs_tali_discgolfpark",
    name: "Tali DiscGolfPark",
    locality: "Helsinki",
    country_code: "FI",
    lat: 60.2181,
    lon: 24.8475,
    holes: 18,
    operational_status: "open",
    confidence_score: 0.95,
    verification_strength: "strong",
    primary_layout: {
      name: "Tali Pro 18",
      holes: 18,
      par_total: 58,
      length_meters: 1980
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true,
      cart_friendly: true,
      has_practice_area: true
    }
  },
  {
    id: "crs_meilahti_discgolf",
    name: "Meilahden frisbeegolfrata",
    locality: "Helsinki",
    country_code: "FI",
    lat: 60.1915,
    lon: 24.9011,
    holes: 16,
    operational_status: "open",
    confidence_score: 0.9,
    verification_strength: "strong",
    primary_layout: {
      name: "Main 16",
      holes: 16,
      par_total: 48,
      length_meters: 1200
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true
    }
  },
  {
    id: "crs_jarva_discgolfpark",
    name: "Järva DiscGolfPark",
    locality: "Stockholm",
    country_code: "SE",
    lat: 59.3976,
    lon: 17.9157,
    holes: 18,
    operational_status: "open",
    confidence_score: 0.95,
    verification_strength: "strong",
    primary_layout: {
      name: "Championship 18",
      holes: 18,
      par_total: 57,
      length_meters: 2150
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true,
      has_pro_shop: true,
      has_restrooms: true
    }
  },
  {
    id: "crs_maple_hill_discgolf",
    name: "Maple Hill Disc Golf",
    locality: "Leicester, MA",
    country_code: "US",
    lat: 42.2472,
    lon: -71.8906,
    holes: 18,
    operational_status: "open",
    confidence_score: 0.98,
    verification_strength: "strong",
    primary_layout: {
      name: "Gold Layout",
      holes: 18,
      par_total: 60,
      length_meters: 2570
    },
    attributes: {
      baskets_permanent: true,
      tees_permanent: true,
      has_pro_shop: true,
      has_restrooms: true
    }
  }
];
