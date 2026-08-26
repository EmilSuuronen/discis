import React, { useState, useEffect } from "react";
import Header from "./components/Header";
import Footer from "./components/Footer";
import SetupScreen from "./components/SetupScreen";
import CourseSelectionScreen from "./components/CourseSelectionScreen";
import GameScreen from "./components/GameScreen/GameScreen";
import SettingsModal from "./components/SettingsModal";
import LanguageModal from "./components/LanguageModal";
import ExitGameModal from "./components/ExitGameModal";
import SavedGameMatrixModal from "./components/SavedGames/SavedGameMatrixModal";
import ModalDialog from "./components/ModalDialog";

const PuttingMinigameScreen = React.lazy(
  () => import("./components/PuttingMinigame/PuttingMinigameScreen")
);

import {
  LOCAL_STORAGE_KEY,
  THEME_STORAGE_KEY,
  LANG_STORAGE_KEY,
  UNIT_STORAGE_KEY,
  THEME_BG_COLORS,
  getRandomPlayerColor,
  DEFAULT_FALLBACK_COURSES
} from "./constants/gameConstants";

import {
  getSavedGames,
  saveGameToHistory,
  deleteSavedGame
} from "./utils/savedGamesStorage";

import { createDefaultHoles, shuffleArray } from "./utils/discGolfLogic";
import { getTranslation } from "./i18n/translations";

export default function App() {
  // 1. Language State
  const [currentLanguage, setCurrentLanguage] = useState(() => {
    try {
      const stored = localStorage.getItem(LANG_STORAGE_KEY);
      if (stored) return stored;
      const navLang = navigator.language || navigator.userLanguage || "";
      if (navLang.startsWith("fi")) return "fi";
      if (navLang.startsWith("sv")) return "sv";
      return "en";
    } catch (e) {
      return "en";
    }
  });

  // Translation helper
  const t = (key, params = {}) => getTranslation(currentLanguage, key, params);

  // 2. Theme State (Default: Dark Orange)
  const [currentTheme, setCurrentTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || "default";
    } catch (e) {
      return "default";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", currentTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    } catch (e) {
      // ignore
    }

    // Dynamically update mobile browser & PWA status bar theme-color
    const themeBg = THEME_BG_COLORS[currentTheme] || "#120c09";
    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement("meta");
      metaThemeColor.name = "theme-color";
      document.head.appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute("content", themeBg);
  }, [currentTheme]);

  // 3. Units State (Meters vs Feet)
  const [distanceUnit, setDistanceUnit] = useState(() => {
    try {
      return localStorage.getItem(UNIT_STORAGE_KEY) || "m";
    } catch (e) {
      return "m";
    }
  });

  // 4. Active Game State
  const [activeGame, setActiveGame] = useState(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  });

  // Save active game to localStorage whenever it changes
  useEffect(() => {
    try {
      if (activeGame) {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(activeGame));
      } else {
        localStorage.removeItem(LOCAL_STORAGE_KEY);
      }
    } catch (e) {
      console.warn("Could not sync active game to localStorage:", e);
    }
  }, [activeGame]);

  // 5. Navigation Screen: 'setup' | 'course_selection' | 'game'
  const [currentScreen, setCurrentScreen] = useState(() => {
    return activeGame ? "game" : "setup";
  });

  // Toggle body classes when active on game or putting screen
  useEffect(() => {
    if (currentScreen === "game" && activeGame) {
      document.body.classList.add("in-game");
    } else {
      document.body.classList.remove("in-game");
    }

    if (currentScreen === "putting") {
      document.body.classList.add("in-putting");
    } else {
      document.body.classList.remove("in-putting");
    }

    return () => {
      document.body.classList.remove("in-game");
      document.body.classList.remove("in-putting");
    };
  }, [currentScreen, activeGame]);

  // 6. Setup Players State
  const [setupPlayers, setSetupPlayers] = useState(() => {
    const defaultColor1 = getRandomPlayerColor();
    const defaultColor2 = getRandomPlayerColor([defaultColor1]);
    return [
      { name: "Pelaaja 1", color: defaultColor1 },
      { name: "Pelaaja 2", color: defaultColor2 }
    ];
  });

  // 7. Saved Games History List
  const [savedGames, setSavedGames] = useState(() => getSavedGames());

  // 8. Modals State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [matrixGameModal, setMatrixGameModal] = useState(null);
  const [genericModal, setGenericModal] = useState({ open: false });

  const showAlert = (message, title = "Discis") => {
    setGenericModal({
      open: true,
      title,
      message,
      confirmText: "OK",
      showCancel: false,
      onConfirm: () => setGenericModal({ open: false })
    });
  };

  // Add new player to setup list
  const handleAddPlayer = (customName = "", autoFocus = false, inputRefs = null) => {
    const usedColors = setupPlayers.map((p) => p.color);
    const newColor = getRandomPlayerColor(usedColors);
    const newIndex = setupPlayers.length + 1;
    const name = customName || t("playerPlaceholder", { num: newIndex });

    const updated = [...setupPlayers, { name, color: newColor }];
    setSetupPlayers(updated);

    if (autoFocus && inputRefs) {
      setTimeout(() => {
        const idx = updated.length - 1;
        if (inputRefs.current[idx]) {
          inputRefs.current[idx].focus();
          inputRefs.current[idx].select();
        }
      }, 50);
    }
  };

  // Randomize player order
  const handleRandomizeOrder = () => {
    setSetupPlayers((prev) => shuffleArray(prev));
  };

  // Quick Start 18 Holes
  const handleQuickStart = () => {
    if (setupPlayers.length === 0) {
      showAlert(t("minPlayersAlert"), t("playersTitle"));
      return;
    }
    const defaultCourse = DEFAULT_FALLBACK_COURSES[0];
    const holes = createDefaultHoles(18);
    const initialPlayers = setupPlayers.map((p) => ({
      name: p.name.trim() || "Player",
      color: p.color,
      scores: Array.from({ length: 18 }, () => null)
    }));

    const newGame = {
      id: `game_${Date.now()}`,
      course: {
        id: defaultCourse.id,
        name: defaultCourse.name,
        locality: defaultCourse.locality,
        holes,
        parTotal: defaultCourse.primary_layout?.par_total || 54
      },
      players: initialPlayers,
      scoreMode: "relative",
      currentHoleIndex: 0,
      timestamp: Date.now(),
      status: "in_progress",
      history: []
    };

    setActiveGame(newGame);
    setCurrentScreen("game");
  };

  // Start round with selected course
  const handleSelectCourseAndStart = (course) => {
    const holes = course.holes || createDefaultHoles(course.holesCount || 18);
    const initialPlayers = setupPlayers.map((p) => ({
      name: p.name.trim() || "Player",
      color: p.color,
      scores: Array.from({ length: holes.length }, () => null)
    }));

    const newGame = {
      id: `game_${Date.now()}`,
      course: {
        id: course.id,
        name: course.name,
        locality: course.locality,
        holes,
        parTotal: typeof course.parTotal === "number" ? course.parTotal : (course.primary_layout?.par_total || null)
      },
      players: initialPlayers,
      scoreMode: course.scoreMode || "relative",
      currentHoleIndex: 0,
      timestamp: Date.now(),
      status: "in_progress",
      history: []
    };

    setActiveGame(newGame);
    setCurrentScreen("game");
  };

  // Exit Game: Save & Exit
  const handleSaveAndExit = () => {
    if (activeGame) {
      const updatedHistory = saveGameToHistory({
        ...activeGame,
        status: "cancelled"
      });
      setSavedGames(updatedHistory);
    }
    setActiveGame(null);
    setIsExitModalOpen(false);
    setCurrentScreen("setup");
  };

  // Exit Game: Discard
  const handleDiscardGame = () => {
    setActiveGame(null);
    setIsExitModalOpen(false);
    setCurrentScreen("setup");
  };

  // Resume unfinished game from saved history
  const handleResumeGame = (game) => {
    setGenericModal({
      open: true,
      title: t("resumeConfirmTitle"),
      message: t("resumeConfirmMessage"),
      confirmText: t("confirmYesBtn"),
      cancelText: t("cancelBtn"),
      showCancel: true,
      onConfirm: () => {
        setActiveGame(game);
        setCurrentScreen("game");
        setGenericModal({ open: false });
      },
      onCancel: () => setGenericModal({ open: false })
    });
  };

  // Delete saved game
  const handleDeleteGame = (gameId) => {
    setGenericModal({
      open: true,
      title: t("deleteGameTitle"),
      message: t("deleteGameConfirmMessage"),
      confirmText: t("deleteBtn"),
      cancelText: t("cancelBtn"),
      showCancel: true,
      onConfirm: () => {
        const updated = deleteSavedGame(gameId);
        setSavedGames(updated);
        setGenericModal({ open: false });
      },
      onCancel: () => setGenericModal({ open: false })
    });
  };

  // Start brand new round after completing
  const handleNewGameFromFinish = () => {
    if (activeGame) {
      const players = activeGame.players || [];
      const ranked = [...players].sort((a, b) => {
        const aSum = a.scores.reduce((sum, s) => sum + (s || 0), 0);
        const bSum = b.scores.reduce((sum, s) => sum + (s || 0), 0);
        return aSum - bSum;
      });

      const winner = ranked[0];

      const updated = saveGameToHistory({
        ...activeGame,
        status: "finished",
        winnerName: winner ? winner.name : ""
      });
      setSavedGames(updated);
    }

    setActiveGame(null);
    setCurrentScreen("setup");
  };

  // Clear all storage & data
  const handleClearData = () => {
    setGenericModal({
      open: true,
      title: t("clearConfirmTitle"),
      message: t("clearConfirmMessage"),
      confirmText: t("clearBtn"),
      cancelText: t("cancelBtn"),
      showCancel: true,
      onConfirm: () => {
        try {
          localStorage.clear();
        } catch (e) {
          // ignore
        }
        window.location.reload();
      },
      onCancel: () => setGenericModal({ open: false })
    });
  };

  return (
    <div id="appRoot">
      {/* App Header */}
      {currentScreen !== "game" && currentScreen !== "putting" && (
        <Header
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenLanguage={() => setIsLanguageOpen(true)}
          currentLanguage={currentLanguage}
          onBrandClick={() => {
            if (currentScreen === "game") {
              setIsExitModalOpen(true);
            } else {
              setCurrentScreen("setup");
            }
          }}
          t={t}
        />
      )}

      {/* Screen Routing */}
      {currentScreen === "setup" && (
        <SetupScreen
          setupPlayers={setupPlayers}
          setSetupPlayers={setSetupPlayers}
          onProceedToCourseSelection={() => setCurrentScreen("course_selection")}
          onQuickStart={handleQuickStart}
          onRandomizeOrder={handleRandomizeOrder}
          onAddPlayer={handleAddPlayer}
          showAlert={showAlert}
          savedGames={savedGames}
          onDeleteGame={handleDeleteGame}
          onResumeGame={handleResumeGame}
          onOpenMatrix={(game) => setMatrixGameModal(game)}
          onOpenPutting={() => setCurrentScreen("putting")}
          currentLanguage={currentLanguage}
          t={t}
        />
      )}

      {currentScreen === "putting" && (
        <React.Suspense
          fallback={
            <div className="putting-screen-container" style={{ justifyContent: "center", alignItems: "center", minHeight: "400px" }}>
              <span style={{ color: "var(--muted)", fontWeight: 600 }}>Loading 3D Putting Range...</span>
            </div>
          }
        >
          <PuttingMinigameScreen
            onExit={() => setCurrentScreen("setup")}
            distanceUnit={distanceUnit}
            t={t}
          />
        </React.Suspense>
      )}

      {currentScreen === "course_selection" && (
        <CourseSelectionScreen
          onSelectCourseAndStart={handleSelectCourseAndStart}
          onBack={() => setCurrentScreen("setup")}
          distanceUnit={distanceUnit}
          t={t}
        />
      )}

      {currentScreen === "game" && activeGame && (
        <GameScreen
          activeGame={activeGame}
          onUpdateGame={(updated) => setActiveGame(updated)}
          onExitGame={() => setIsExitModalOpen(true)}
          onNewGame={handleNewGameFromFinish}
          distanceUnit={distanceUnit}
          t={t}
        />
      )}

      {/* App Footer */}
      {currentScreen !== "game" && currentScreen !== "putting" && (
        <Footer t={t} />
      )}

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={(themeId) => setCurrentTheme(themeId)}
        distanceUnit={distanceUnit}
        onToggleUnit={(u) => {
          setDistanceUnit(u);
          try {
            localStorage.setItem(UNIT_STORAGE_KEY, u);
          } catch (e) {}
        }}
        onClearData={handleClearData}
        t={t}
      />

      {/* Language Modal */}
      <LanguageModal
        isOpen={isLanguageOpen}
        onClose={() => setIsLanguageOpen(false)}
        currentLanguage={currentLanguage}
        onSelectLanguage={(code) => {
          setCurrentLanguage(code);
          try {
            localStorage.setItem(LANG_STORAGE_KEY, code);
          } catch (e) {}
        }}
        t={t}
      />

      {/* Exit Game Modal */}
      <ExitGameModal
        isOpen={isExitModalOpen}
        onClose={() => setIsExitModalOpen(false)}
        onSaveAndExit={handleSaveAndExit}
        onDiscard={handleDiscardGame}
        t={t}
      />

      {/* Saved Game Matrix Modal */}
      <SavedGameMatrixModal
        isOpen={matrixGameModal !== null}
        onClose={() => setMatrixGameModal(null)}
        gameData={matrixGameModal}
        t={t}
      />

      {/* Generic Alert & Confirmation Modal */}
      <ModalDialog
        modal={genericModal}
        onClose={() => setGenericModal({ open: false })}
      />
    </div>
  );
}
