import React, { useState, useEffect, useMemo } from "react";
import {
  fetchCountries,
  fetchRegions,
  fetchCourses,
  calculateDistanceKm,
  kmToMiles,
  getUserCoordinates
} from "../services/discGolfApi";
import {
  CUSTOM_COURSES_KEY,
  DEFAULT_FALLBACK_COURSES
} from "../constants/gameConstants";
import { createDefaultHoles } from "../utils/discGolfLogic";
import { MapPinIcon } from "./icons/Icons";

export default function CourseSelectionScreen({
  onSelectCourseAndStart,
  onBack,
  distanceUnit = "m",
  t
}) {
  const [activeTab, setActiveTab] = useState("api"); // 'api' | 'recent' | 'custom'
  const [countries, setCountries] = useState([]);
  const [regions, setRegions] = useState([]);
  const [selectedCountry, setSelectedCountry] = useState("FI"); // Default Finland or first
  const [selectedRegion, setSelectedRegion] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [apiCourses, setApiCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);

  // GPS Location State
  const [userLocation, setUserLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState("");

  // Custom Courses stored in localStorage
  const [customCourses, setCustomCourses] = useState(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_COURSES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  });

  // Recently played courses
  const [recentCourses, setRecentCourses] = useState(() => {
    try {
      const raw = localStorage.getItem("discis_recent_courses");
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  });

  // Course Customizer Modal State
  const [selectedCourseForSetup, setSelectedCourseForSetup] = useState(null);
  const [configuredHoleCount, setConfiguredHoleCount] = useState(18);
  const [configuredPars, setConfiguredPars] = useState([]);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Custom Course Builder Modal
  const [isCustomBuilderOpen, setIsCustomBuilderOpen] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseHoles, setNewCourseHoles] = useState(18);
  const [newCourseDefaultPar, setNewCourseDefaultPar] = useState(3);

  const getT = (key, params, fallback) => (t ? t(key, params) : fallback);

  // Load countries on mount
  useEffect(() => {
    let isMounted = true;
    async function loadMeta() {
      try {
        const [cList, rList] = await Promise.all([
          fetchCountries(),
          fetchRegions()
        ]);
        if (isMounted) {
          setCountries(cList);
          setRegions(rList);
        }
      } catch (err) {
        console.warn("Could not load API metadata", err);
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load courses when selected country/region changes
  useEffect(() => {
    let isMounted = true;
    async function loadCourseList() {
      setIsLoadingCourses(true);
      try {
        const data = await fetchCourses({
          country: selectedCountry,
          region: selectedRegion,
          limit: 100
        });
        if (isMounted && data && Array.isArray(data.courses)) {
          setApiCourses(data.courses);
        }
      } catch (err) {
        console.warn("Failed to load courses:", err);
      } finally {
        if (isMounted) setIsLoadingCourses(false);
      }
    }
    loadCourseList();
    return () => {
      isMounted = false;
    };
  }, [selectedCountry, selectedRegion]);

  // Request GPS Location & Sort by distance
  const handleFindNearby = async () => {
    setIsLocating(true);
    setGpsStatusMessage(getT("locatingGps", {}, "Locating your position..."));
    try {
      const coords = await getUserCoordinates();
      setUserLocation(coords);
      setGpsStatusMessage(getT("gpsLocationFound", {}, "Location found! Courses sorted by nearest distance."));
      // Clear message after 4s
      setTimeout(() => setGpsStatusMessage(""), 4000);
    } catch (err) {
      console.warn("GPS error:", err);
      setGpsStatusMessage(getT("gpsError", {}, "Could not retrieve location."));
      setTimeout(() => setGpsStatusMessage(""), 4000);
    } finally {
      setIsLocating(false);
    }
  };

  // Filtered & Sorted Courses
  const processedCourses = useMemo(() => {
    let list = [];
    if (activeTab === "custom") {
      list = customCourses;
    } else if (activeTab === "recent") {
      list = recentCourses;
    } else {
      list = apiCourses.length > 0 ? apiCourses : DEFAULT_FALLBACK_COURSES;
    }

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((c) => {
        const name = (c.name || "").toLowerCase();
        const loc = (c.locality || "").toLowerCase();
        const op = (c.operator_name || "").toLowerCase();
        return name.includes(q) || loc.includes(q) || op.includes(q);
      });
    }

    // If user GPS location is known, calculate distance and sort
    if (userLocation) {
      list = list.map((course) => {
        const distKm =
          course.lat != null && course.lon != null
            ? calculateDistanceKm(
                userLocation.latitude,
                userLocation.longitude,
                course.lat,
                course.lon
              )
            : null;
        return { ...course, distanceKm: distKm };
      });

      list.sort((a, b) => {
        if (a.distanceKm != null && b.distanceKm != null) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm != null) return -1;
        if (b.distanceKm != null) return 1;
        return 0;
      });
    }

    return list;
  }, [activeTab, customCourses, recentCourses, apiCourses, searchQuery, userLocation]);

  // Open Course Customizer
  const handleOpenCourseCustomizer = (course) => {
    setSelectedCourseForSetup(course);
    const holeCount =
      course.primary_layout?.holes || course.holes || 18;
    setConfiguredHoleCount(holeCount);
    
    // Default hole pars: 3 per hole or primary_layout par
    const defaultPars = Array.from({ length: holeCount }, () => 3);
    setConfiguredPars(defaultPars);
    setIsConfigModalOpen(true);
  };

  // Start Round with configured course
  const handleStartRound = (course, holesCount, pars) => {
    const finalHoles = createDefaultHoles(holesCount, 3, pars);
    const finalizedCourse = {
      id: course.id || `custom_${Date.now()}`,
      name: course.name || "Disc Golf Course",
      locality: course.locality || "",
      country_code: course.country_code || "",
      holesCount: holesCount,
      holes: finalHoles,
      parTotal: finalHoles.reduce((acc, h) => acc + h.par, 0),
      attributes: course.attributes || null
    };

    // Save to recent courses
    try {
      const updatedRecents = [
        course,
        ...recentCourses.filter((rc) => rc.id !== course.id)
      ].slice(0, 10);
      localStorage.setItem("discis_recent_courses", JSON.stringify(updatedRecents));
      setRecentCourses(updatedRecents);
    } catch (e) {
      // ignore
    }

    setIsConfigModalOpen(false);
    onSelectCourseAndStart(finalizedCourse);
  };

  // Save new custom course preset
  const handleSaveCustomCourse = () => {
    if (!newCourseName.trim()) return;
    const holeCount = Math.max(1, Math.min(36, parseInt(newCourseHoles, 10) || 18));
    const defPar = Math.max(2, Math.min(6, parseInt(newCourseDefaultPar, 10) || 3));
    const pars = Array.from({ length: holeCount }, () => defPar);

    const customObj = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: newCourseName.trim(),
      locality: "Custom Course",
      holes: holeCount,
      operational_status: "open",
      confidence_score: 1.0,
      verification_strength: "strong",
      primary_layout: {
        name: "Custom Layout",
        holes: holeCount,
        par_total: holeCount * defPar
      },
      attributes: {
        baskets_permanent: true,
        tees_permanent: true
      }
    };

    const updated = [customObj, ...customCourses];
    setCustomCourses(updated);
    try {
      localStorage.setItem(CUSTOM_COURSES_KEY, JSON.stringify(updated));
    } catch (e) {
      // ignore
    }

    setIsCustomBuilderOpen(false);
    setNewCourseName("");
    handleStartRound(customObj, holeCount, pars);
  };

  return (
    <main className="main-content">
      {/* Course Header & Tabs */}
      <section className="card">
        <div className="course-screen-header">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onBack}
              style={{ padding: "6px 12px", fontSize: "0.85rem" }}
            >
              ⬅ {getT("backBtn", {}, "Back")}
            </button>
            <h2 className="card-title" style={{ margin: 0 }}>
              ⛳ {getT("courseSelectionTitle", {}, "Select Course")}
            </h2>
            <div style={{ width: "60px" }} />
          </div>

          {/* Navigation Tabs: Directory | Recents | Custom */}
          <div className="course-tabs-bar">
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "api" ? "active" : ""}`}
              onClick={() => setActiveTab("api")}
            >
              🌐 {getT("apiCoursesTab", {}, "Directory")}
            </button>
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "recent" ? "active" : ""}`}
              onClick={() => setActiveTab("recent")}
            >
              🕒 {getT("recentCoursesTab", {}, "Recents")} ({recentCourses.length})
            </button>
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "custom" ? "active" : ""}`}
              onClick={() => setActiveTab("custom")}
            >
              🛠️ {getT("customCourseTab", {}, "Custom")}
            </button>
          </div>

          {/* GPS Nearby Button */}
          <button
            type="button"
            className={`btn-gps-nearby ${isLocating ? "locating" : ""}`}
            onClick={handleFindNearby}
            disabled={isLocating}
          >
            <MapPinIcon size={18} />
            {isLocating
              ? getT("locatingGps", {}, "Locating...")
              : getT("findNearbyBtn", {}, "Find Nearby Courses (GPS)")}
          </button>

          {gpsStatusMessage && (
            <div style={{ fontSize: "0.8rem", color: "var(--accent)", textAlign: "center", fontWeight: 600 }}>
              {gpsStatusMessage}
            </div>
          )}

          {/* Search Input */}
          <div className="search-box-wrapper">
            <svg
              className="search-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder={getT("searchPlaceholder", {}, "Search course, city, or location...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                &times;
              </button>
            )}
          </div>

          {/* Country & Region Filters (in Directory Tab) */}
          {activeTab === "api" && (
            <div className="filters-row">
              <select
                className="select-filter"
                value={selectedCountry}
                onChange={(e) => {
                  setSelectedCountry(e.target.value);
                  setSelectedRegion("");
                }}
                aria-label="Filter by Country"
              >
                <option value="">{getT("filterAllCountries", {}, "All Countries")}</option>
                {countries.map((c) => (
                  <option key={c.country_code} value={c.country_code}>
                    {c.country_name} ({c.course_count || 0})
                  </option>
                ))}
              </select>

              {regions && regions.filter((r) => r.country_code === selectedCountry).length > 0 && (
                <select
                  className="select-filter"
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  aria-label="Filter by Region"
                >
                  <option value="">{getT("filterAllRegions", {}, "All Regions")}</option>
                  {regions
                    .filter((r) => r.country_code === selectedCountry)
                    .map((r) => (
                      <option key={r.region_code} value={r.region_code}>
                        {r.region_name} ({r.course_count || 0})
                      </option>
                    ))}
                </select>
              )}
            </div>
          )}

          {/* Create Custom Course Button */}
          {activeTab === "custom" && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsCustomBuilderOpen(true)}
            >
              {getT("createCustomCourseBtn", {}, "+ Create New Custom Course")}
            </button>
          )}
        </div>
      </section>

      {/* Course List Results */}
      <section>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", padding: "0 4px" }}>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)", fontWeight: 700 }}>
            {getT("coursesFoundCount", { count: processedCourses.length }, `${processedCourses.length} courses found`)}
          </span>
          {isLoadingCourses && (
            <span style={{ fontSize: "0.8rem", color: "var(--accent)" }}>
              Ladataan...
            </span>
          )}
        </div>

        {processedCourses.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "30px 20px" }}>
            <p style={{ color: "var(--muted)", marginBottom: "16px" }}>
              {activeTab === "recent"
                ? getT("noRecentCourses", {}, "No recent courses.")
                : getT("noCoursesFound", {}, "No courses found matching criteria.")}
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const fallback = DEFAULT_FALLBACK_COURSES[0];
                handleOpenCourseCustomizer(fallback);
              }}
            >
              ⚡ Käytä standardirataa (18 väylää)
            </button>
          </div>
        ) : (
          <div className="courses-list">
            {processedCourses.map((course) => {
              const holesCount =
                course.primary_layout?.holes || course.holes || 18;
              const parTotal =
                course.primary_layout?.par_total || holesCount * 3;
              const lengthM = course.primary_layout?.length_meters;
              const lengthFt = lengthM ? Math.round(lengthM * 3.28084) : null;

              // Distance away formatting
              let distanceFormatted = null;
              if (course.distanceKm != null) {
                if (distanceUnit === "ft") {
                  const miles = kmToMiles(course.distanceKm);
                  distanceFormatted = getT(
                    "distanceAwayMiles",
                    { dist: miles.toFixed(1) },
                    `${miles.toFixed(1)} mi away`
                  );
                } else {
                  distanceFormatted = getT(
                    "distanceAwayKm",
                    { dist: course.distanceKm.toFixed(1) },
                    `${course.distanceKm.toFixed(1)} km away`
                  );
                }
              }

              return (
                <div
                  key={course.id}
                  className="course-card-item"
                  onClick={() => handleOpenCourseCustomizer(course)}
                >
                  <div className="course-item-top">
                    <h3 className="course-item-title">{course.name}</h3>
                    {distanceFormatted && (
                      <span className="course-distance-badge">
                        📍 {distanceFormatted}
                      </span>
                    )}
                  </div>

                  <div className="course-item-meta">
                    {course.locality && <span>📍 {course.locality}</span>}
                    {course.country_code && <span>🌍 {course.country_code}</span>}
                    {course.operational_status && (
                      <span style={{ color: course.operational_status === "open" ? "#10b981" : "var(--muted)" }}>
                        • {course.operational_status === "open" ? getT("badgeOpen", {}, "Open") : course.operational_status}
                      </span>
                    )}
                  </div>

                  <div className="course-metrics-row">
                    <span className="metric-pill highlight">
                      ⛳ {getT("holesCount", { count: holesCount }, `${holesCount} holes`)}
                    </span>
                    <span className="metric-pill">
                      🎯 {getT("parTotal", { par: parTotal }, `Par ${parTotal}`)}
                    </span>
                    {lengthM && (
                      <span className="metric-pill">
                        📏 {distanceUnit === "ft" ? getT("lengthFeet", { len: lengthFt }, `${lengthFt} ft`) : getT("lengthMeters", { len: lengthM }, `${lengthM} m`)}
                      </span>
                    )}
                  </div>

                  {/* Amenities / Badges */}
                  <div className="course-badges-row">
                    {course.verification_strength && (
                      <span className="course-tag verified">
                        ✓ {course.verification_strength}
                      </span>
                    )}
                    {course.attributes?.baskets_permanent && (
                      <span className="course-tag">🧺 {getT("badgePermanentBaskets", {}, "Permanent Baskets")}</span>
                    )}
                    {course.attributes?.tees_permanent && (
                      <span className="course-tag">🟦 {getT("badgeTees", {}, "Tee Pads")}</span>
                    )}
                    {course.attributes?.has_restrooms && (
                      <span className="course-tag">🚻 {getT("badgeRestrooms", {}, "Restrooms")}</span>
                    )}
                    {course.attributes?.has_drinking_water && (
                      <span className="course-tag">💧 {getT("badgeWater", {}, "Drinking Water")}</span>
                    )}
                    {course.attributes?.dog_friendly && (
                      <span className="course-tag">🐕 {getT("badgeDogFriendly", {}, "Dog Friendly")}</span>
                    )}
                  </div>

                  {/* Select CTA */}
                  <div style={{ marginTop: "12px", display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: "8px 16px", fontSize: "0.85rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenCourseCustomizer(course);
                      }}
                    >
                      {getT("startRoundWithCourseBtn", {}, "Select Course")} ➔
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* API Attribution Notice */}
        <div className="course-attribution-banner">
          <a href="https://discgolfapi.com" target="_blank" rel="noopener noreferrer">
            {getT("appAttribution", {}, "Course data supplied by DiscGolfAPI")}
          </a>
        </div>
      </section>

      {/* Course Layout Customizer Modal */}
      {isConfigModalOpen && selectedCourseForSetup && (
        <div className="modal-overlay" onClick={() => setIsConfigModalOpen(false)}>
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <h2>{selectedCourseForSetup.name}</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsConfigModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <p className="card-subtitle">
                Tarkista väylämäärä ja par-tulokset ennen kierroksen aloittamista:
              </p>

              {/* Quick Hole Count Presets */}
              <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
                {[9, 18, 27].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`btn ${configuredHoleCount === num ? "btn-primary" : "btn-secondary"}`}
                    style={{ flex: 1, padding: "8px" }}
                    onClick={() => {
                      setConfiguredHoleCount(num);
                      setConfiguredPars(Array.from({ length: num }, () => 3));
                    }}
                  >
                    {num} väylää
                  </button>
                ))}
              </div>

              {/* Individual Hole Pars Grid */}
              <div style={{ maxHeight: "240px", overflowY: "auto", paddingRight: "4px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                  {Array.from({ length: configuredHoleCount }).map((_, idx) => {
                    const currentPar = configuredPars[idx] || 3;
                    return (
                      <div
                        key={idx}
                        style={{
                          background: "var(--row-bg)",
                          border: "1px solid var(--card-border)",
                          borderRadius: "8px",
                          padding: "6px 8px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between"
                        }}
                      >
                        <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--muted)" }}>
                          #{idx + 1}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "0.8rem", color: "var(--text)" }}>Par</span>
                          <select
                            value={currentPar}
                            onChange={(e) => {
                              const next = [...configuredPars];
                              next[idx] = parseInt(e.target.value, 10);
                              setConfiguredPars(next);
                            }}
                            style={{
                              background: "var(--card)",
                              color: "var(--accent)",
                              border: "1px solid var(--card-border)",
                              borderRadius: "4px",
                              padding: "2px 4px",
                              fontWeight: 800,
                              outline: "none"
                            }}
                          >
                            <option value="2">2</option>
                            <option value="3">3</option>
                            <option value="4">4</option>
                            <option value="5">5</option>
                            <option value="6">6</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ textAlign: "right", fontSize: "0.85rem", fontWeight: 700, color: "var(--accent)" }}>
                Yhteensä Par {configuredPars.slice(0, configuredHoleCount).reduce((a, b) => a + (b || 3), 0)}
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsConfigModalOpen(false)}
              >
                {getT("cancelBtn", {}, "Cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  handleStartRound(
                    selectedCourseForSetup,
                    configuredHoleCount,
                    configuredPars
                  )
                }
              >
                🚀 Aloita peli ({configuredHoleCount} väylää)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Course Creator Builder Modal */}
      {isCustomBuilderOpen && (
        <div className="modal-overlay" onClick={() => setIsCustomBuilderOpen(false)}>
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="modal-header">
              <h2>{getT("customCourseModalTitle", {}, "Create Custom Course")}</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsCustomBuilderOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("customCourseNameLabel", {}, "Course Name")}
                </label>
                <input
                  type="text"
                  className="search-input"
                  placeholder={getT("customCourseNamePlaceholder", {}, "e.g. Backyard 9")}
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("customCourseHolesLabel", {}, "Number of Holes")}
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[9, 18, 27].map((h) => (
                    <button
                      key={h}
                      type="button"
                      className={`btn ${newCourseHoles === h ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1 }}
                      onClick={() => setNewCourseHoles(h)}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("customCourseDefaultPar", {}, "Default Par")}
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[3, 4, 5].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`btn ${newCourseDefaultPar === p ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1 }}
                      onClick={() => setNewCourseDefaultPar(p)}
                    >
                      Par {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsCustomBuilderOpen(false)}
              >
                {getT("cancelBtn", {}, "Cancel")}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!newCourseName.trim()}
                onClick={handleSaveCustomCourse}
              >
                {getT("customCourseSaveBtn", {}, "Save & Select Course")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
