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
  const [selectedCountry, setSelectedCountry] = useState("FI");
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
  const [selectedScoreMode, setSelectedScoreMode] = useState("relative");
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Custom Course Builder Modal
  const [isCustomBuilderOpen, setIsCustomBuilderOpen] = useState(false);
  const [newCourseName, setNewCourseName] = useState("");
  const [newCourseHoles, setNewCourseHoles] = useState(18);
  const [newCourseTotalPar, setNewCourseTotalPar] = useState(54);
  const [customScoreMode, setCustomScoreMode] = useState("relative");

  const handleOpenCustomBuilder = () => {
    setNewCourseName("");
    setNewCourseHoles(18);
    setNewCourseTotalPar(54);
    setCustomScoreMode("relative");
    setIsCustomBuilderOpen(true);
  };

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
    setGpsStatusMessage(getT("locatingGps", {}, "Locating position..."));
    try {
      const coords = await getUserCoordinates();
      setUserLocation(coords);
      setGpsStatusMessage(getT("gpsLocationFound", {}, "Location found. Courses sorted by distance."));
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

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((c) => {
        const name = (c.name || "").toLowerCase();
        const loc = (c.locality || "").toLowerCase();
        const op = (c.operator_name || "").toLowerCase();
        return name.includes(q) || loc.includes(q) || op.includes(q);
      });
    }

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
    setSelectedScoreMode("relative");
    setIsConfigModalOpen(true);
  };

  // Start Round with configured course
  const handleStartRound = (course, holesCount, scoreMode = "relative") => {
    const finalHoles = createDefaultHoles(holesCount);

    let parTotal = null;
    if (typeof course.parTotal === "number") {
      parTotal = course.parTotal;
    } else if (typeof course.primary_layout?.par_total === "number") {
      const defaultCourseHoles = course.primary_layout?.holes || course.holes;
      if (holesCount === defaultCourseHoles) {
        parTotal = course.primary_layout.par_total;
      }
    }

    const finalizedCourse = {
      id: course.id || `custom_${Date.now()}`,
      name: course.name || "Disc Golf Course",
      locality: course.locality || "",
      country_code: course.country_code || "",
      holesCount: holesCount,
      holes: finalHoles,
      parTotal: parTotal,
      scoreMode: scoreMode || "relative",
      attributes: course.attributes || null
    };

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

  // Save new custom course preset & start round
  const handleSaveCustomCourse = () => {
    const holeCount = Math.max(1, Math.min(36, parseInt(newCourseHoles, 10) || 18));
    const customPar = parseInt(newCourseTotalPar, 10) || (holeCount * 3);
    const courseName =
      newCourseName.trim() || getT("customCourseDefaultName", {}, "Custom Course");

    const customObj = {
      id: `custom_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: courseName,
      locality: getT("customCourseTab", {}, "Custom Course"),
      holes: holeCount,
      parTotal: customPar,
      scoreMode: customScoreMode || "relative",
      operational_status: "open",
      confidence_score: 1.0,
      verification_strength: "strong",
      primary_layout: {
        name: "Custom Layout",
        holes: holeCount,
        par_total: customPar
      },
      attributes: {
        baskets_permanent: true,
        tees_permanent: true
      }
    };

    const updated = [
      customObj,
      ...customCourses.filter(
        (c) => c.name !== customObj.name || c.holes !== customObj.holes
      )
    ];
    setCustomCourses(updated);
    try {
      localStorage.setItem(CUSTOM_COURSES_KEY, JSON.stringify(updated));
    } catch (e) {
      // ignore
    }

    setIsCustomBuilderOpen(false);
    setNewCourseName("");
    setNewCourseHoles(18);
    setNewCourseTotalPar(54);
    handleStartRound(customObj, holeCount);
  };

  return (
    <main className="main-content">
      {/* Course Header & Tabs */}
      <section className="card">
        <div className="course-screen-header">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onBack}
              style={{ padding: "6px 12px", fontSize: "0.85rem" }}
            >
              {getT("backBtn", {}, "Back")}
            </button>
            <h2 className="card-title" style={{ margin: 0, fontSize: "1.1rem" }}>
              {getT("courseSelectionTitle", {}, "Select Course")}
            </h2>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleOpenCustomBuilder}
              style={{ padding: "6px 12px", fontSize: "0.82rem", fontWeight: 700 }}
            >
              + {getT("customBtn", {}, "Custom")}
            </button>
          </div>

          {/* Navigation Tabs: Directory | Recents | Custom */}
          <div className="course-tabs-bar">
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "api" ? "active" : ""}`}
              onClick={() => setActiveTab("api")}
            >
              {getT("apiCoursesTab", {}, "Directory")}
            </button>
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "recent" ? "active" : ""}`}
              onClick={() => setActiveTab("recent")}
            >
              {getT("recentCoursesTab", {}, "Recents")} ({recentCourses.length})
            </button>
            <button
              type="button"
              className={`course-tab-btn ${activeTab === "custom" ? "active" : ""}`}
              onClick={() => setActiveTab("custom")}
            >
              {getT("customCourseTab", {}, "Custom")}
            </button>
          </div>

          {/* Action Row: GPS Nearby + Custom Course */}
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              className="btn-gps-nearby"
              style={{ flex: 1 }}
              onClick={handleFindNearby}
              disabled={isLocating}
            >
              <MapPinIcon size={16} />
              {isLocating
                ? getT("locatingGps", {}, "Locating...")
                : getT("findNearbyBtn", {}, "GPS Nearby")}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{
                flex: 1,
                fontWeight: 700,
                fontSize: "0.85rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px"
              }}
              onClick={handleOpenCustomBuilder}
            >
              + {getT("customCourseActionBtn", {}, "Custom Course")}
            </button>
          </div>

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
              {getT("createCustomCourseBtn", {}, "Create Custom Course")}
            </button>
          )}
        </div>
      </section>

      {/* Course List Results */}
      <section>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px", padding: "0 4px" }}>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)", fontWeight: 700 }}>
            {getT("coursesFoundCount", { count: processedCourses.length }, `${processedCourses.length} courses found`)}
          </span>
          {isLoadingCourses && (
            <span style={{ fontSize: "0.8rem", color: "var(--accent)" }}>
              ...
            </span>
          )}
        </div>

        {processedCourses.length === 0 ? (
          <div className="card" style={{ textAlign: "center", padding: "24px 16px" }}>
            <p style={{ color: "var(--muted)", marginBottom: "14px" }}>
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
              Standard (18)
            </button>
          </div>
        ) : (
          <div className="courses-list">
            {processedCourses.map((course) => {
              const holesCount =
                course.primary_layout?.holes || course.holes || 18;
              const parTotal =
                course.parTotal || course.primary_layout?.par_total || null;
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
                        {distanceFormatted}
                      </span>
                    )}
                  </div>

                  <div className="course-item-meta">
                    {course.locality && <span>{course.locality}</span>}
                    {course.country_code && <span>({course.country_code})</span>}
                    {course.operational_status && (
                      <span style={{ color: course.operational_status === "open" ? "var(--good)" : "var(--muted)" }}>
                        • {course.operational_status === "open" ? getT("badgeOpen", {}, "Open") : course.operational_status}
                      </span>
                    )}
                  </div>

                  <div className="course-metrics-row">
                    <span className="metric-pill highlight">
                      {getT("holesCount", { count: holesCount }, `${holesCount} holes`)}
                    </span>
                    {parTotal && (
                      <span className="metric-pill">
                        {getT("parTotal", { par: parTotal }, `Par ${parTotal}`)}
                      </span>
                    )}
                    {lengthM && (
                      <span className="metric-pill">
                        {distanceUnit === "ft" ? getT("lengthFeet", { len: lengthFt }, `${lengthFt} ft`) : getT("lengthMeters", { len: lengthM }, `${lengthM} m`)}
                      </span>
                    )}
                  </div>

                  {/* Amenities / Badges */}
                  <div className="course-badges-row">
                    {course.verification_strength && (
                      <span className="course-tag verified">
                        {course.verification_strength}
                      </span>
                    )}
                    {course.attributes?.baskets_permanent && (
                      <span className="course-tag">{getT("badgePermanentBaskets", {}, "Permanent Baskets")}</span>
                    )}
                    {course.attributes?.tees_permanent && (
                      <span className="course-tag">{getT("badgeTees", {}, "Tee Pads")}</span>
                    )}
                    {course.attributes?.has_restrooms && (
                      <span className="course-tag">{getT("badgeRestrooms", {}, "Restrooms")}</span>
                    )}
                    {course.attributes?.has_drinking_water && (
                      <span className="course-tag">{getT("badgeWater", {}, "Drinking Water")}</span>
                    )}
                    {course.attributes?.dog_friendly && (
                      <span className="course-tag">{getT("badgeDogFriendly", {}, "Dog Friendly")}</span>
                    )}
                  </div>

                  {/* Select CTA */}
                  <div style={{ marginTop: "10px", display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: "7px 14px", fontSize: "0.82rem" }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenCourseCustomizer(course);
                      }}
                    >
                      {getT("startRoundWithCourseBtn", {}, "Select Course")}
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
              <div>
                <h2>{selectedCourseForSetup.name}</h2>
                <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
                  {selectedCourseForSetup.locality}
                  {selectedCourseForSetup.country_code ? ` (${selectedCourseForSetup.country_code})` : ""}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setIsConfigModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="modal-body">
              <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "8px" }}>
                {getT("customCourseHolesLabel", {}, "Number of Holes")}
              </label>

              {/* Quick Hole Count Presets */}
              <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
                {Array.from(new Set([
                  selectedCourseForSetup.primary_layout?.holes || selectedCourseForSetup.holes || 18,
                  9,
                  18,
                  27
                ])).sort((a, b) => a - b).map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={`btn ${configuredHoleCount === num ? "btn-primary" : "btn-secondary"}`}
                    style={{ flex: 1, padding: "10px" }}
                    onClick={() => setConfiguredHoleCount(num)}
                  >
                    {getT("holesCount", { count: num }, `${num} holes`)}
                  </button>
                ))}
              </div>

              {/* Score Keeping Mode Selector */}
              <div style={{ marginTop: "16px", marginBottom: "16px" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "8px" }}>
                  {getT("scoreModeLabel", {}, "Score Keeping Mode")}
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    className={`btn ${selectedScoreMode === "relative" ? "btn-primary" : "btn-secondary"}`}
                    style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "10px", textAlign: "left" }}
                    onClick={() => setSelectedScoreMode("relative")}
                  >
                    <span style={{ fontWeight: 800, fontSize: "0.88rem" }}>
                      {getT("scoreModeRelative", {}, "Relation to Par (+/-)")}
                    </span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.8, marginTop: "2px" }}>
                      {getT("scoreModeRelativeDesc", {}, "Track Birdie, Par, Bogey (Default)")}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`btn ${selectedScoreMode === "throws" ? "btn-primary" : "btn-secondary"}`}
                    style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "10px", textAlign: "left" }}
                    onClick={() => setSelectedScoreMode("throws")}
                  >
                    <span style={{ fontWeight: 800, fontSize: "0.88rem" }}>
                      {getT("scoreModeThrows", {}, "Total Throws (1, 2, 3...)")}
                    </span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.8, marginTop: "2px" }}>
                      {getT("scoreModeThrowsDesc", {}, "Track total throw count")}
                    </span>
                  </button>
                </div>
              </div>

              {(selectedCourseForSetup.primary_layout?.par_total || selectedCourseForSetup.parTotal) && (
                <div style={{ background: "var(--row-bg)", padding: "12px", borderRadius: "8px", border: "1px solid var(--card-border)", fontSize: "0.88rem", display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--muted)", fontWeight: 600 }}>{getT("courseParLabel", {}, "Course Par")}:</span>
                  <span style={{ fontWeight: 800, color: "var(--accent)" }}>
                    Par {selectedCourseForSetup.primary_layout?.par_total || selectedCourseForSetup.parTotal}
                  </span>
                </div>
              )}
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
                    selectedScoreMode
                  )
                }
              >
                {getT("startRoundWithCourseBtn", {}, "Start Round")}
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
              <h2>{getT("customCourseModalTitle", {}, "Custom Course")}</h2>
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
                  {getT("customCourseNameLabel", {}, "Course Name (Optional)")}
                </label>
                <input
                  type="text"
                  className="search-input"
                  placeholder={getT("customCourseNamePlaceholder", {}, "e.g. Custom Course")}
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  autoFocus
                />
              </div>

              {/* Hole count with stepper & presets */}
              <div style={{ marginTop: "14px" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("customCourseHolesLabel", {}, "Number of Holes")}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minWidth: "44px", height: "42px", fontSize: "1.2rem", fontWeight: 700, padding: 0 }}
                    onClick={() => {
                      const current = parseInt(newCourseHoles, 10) || 18;
                      const next = Math.max(1, current - 1);
                      setNewCourseHoles(next);
                      const currentPar = parseInt(newCourseTotalPar, 10);
                      if (currentPar === current * 3) {
                        setNewCourseTotalPar(next * 3);
                      }
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="36"
                    className="search-input"
                    style={{ textAlign: "center", fontWeight: 700, fontSize: "1.05rem" }}
                    value={newCourseHoles}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val)) {
                        setNewCourseHoles(val);
                      } else {
                        setNewCourseHoles("");
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minWidth: "44px", height: "42px", fontSize: "1.2rem", fontWeight: 700, padding: 0 }}
                    onClick={() => {
                      const current = parseInt(newCourseHoles, 10) || 18;
                      const next = Math.min(36, current + 1);
                      setNewCourseHoles(next);
                      const currentPar = parseInt(newCourseTotalPar, 10);
                      if (currentPar === current * 3) {
                        setNewCourseTotalPar(next * 3);
                      }
                    }}
                  >
                    +
                  </button>
                </div>
                <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                  {[9, 18, 27].map((h) => (
                    <button
                      key={h}
                      type="button"
                      className={`btn ${Number(newCourseHoles) === h ? "btn-primary" : "btn-secondary"}`}
                      style={{ flex: 1, padding: "6px 0", fontSize: "0.82rem" }}
                      onClick={() => {
                        setNewCourseHoles(h);
                        setNewCourseTotalPar(h * 3);
                      }}
                    >
                      {getT("holesCount", { count: h }, `${h} holes`)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Total Par with stepper & chips */}
              <div style={{ marginTop: "14px" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("customCourseTotalParLabel", {}, "Total Course Par")}
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minWidth: "44px", height: "42px", fontSize: "1.2rem", fontWeight: 700, padding: 0 }}
                    onClick={() => {
                      const current = parseInt(newCourseTotalPar, 10) || 54;
                      setNewCourseTotalPar(Math.max(1, current - 1));
                    }}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    className="search-input"
                    style={{ textAlign: "center", fontWeight: 700, fontSize: "1.05rem" }}
                    value={newCourseTotalPar}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setNewCourseTotalPar(!isNaN(val) ? val : "");
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minWidth: "44px", height: "42px", fontSize: "1.2rem", fontWeight: 700, padding: 0 }}
                    onClick={() => {
                      const current = parseInt(newCourseTotalPar, 10) || 54;
                      setNewCourseTotalPar(Math.min(200, current + 1));
                    }}
                  >
                    +
                  </button>
                </div>
                <div style={{ display: "flex", gap: "6px", marginTop: "8px", flexWrap: "wrap" }}>
                  {[27, 54, 58, 60].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`player-chip ${Number(newCourseTotalPar) === p ? "active" : ""}`}
                      style={{ fontSize: "0.8rem", padding: "4px 10px" }}
                      onClick={() => setNewCourseTotalPar(p)}
                    >
                      Par {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Score Keeping Mode Selector */}
              <div style={{ marginTop: "14px" }}>
                <label style={{ display: "block", fontSize: "0.85rem", fontWeight: 700, marginBottom: "6px" }}>
                  {getT("scoreModeLabel", {}, "Score Keeping Mode")}
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    className={`btn ${customScoreMode === "relative" ? "btn-primary" : "btn-secondary"}`}
                    style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "10px", textAlign: "left" }}
                    onClick={() => setCustomScoreMode("relative")}
                  >
                    <span style={{ fontWeight: 800, fontSize: "0.88rem" }}>
                      {getT("scoreModeRelative", {}, "Relation to Par (+/-)")}
                    </span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.8, marginTop: "2px" }}>
                      {getT("scoreModeRelativeDesc", {}, "Track Birdie, Par, Bogey (Default)")}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`btn ${customScoreMode === "throws" ? "btn-primary" : "btn-secondary"}`}
                    style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "10px", textAlign: "left" }}
                    onClick={() => setCustomScoreMode("throws")}
                  >
                    <span style={{ fontWeight: 800, fontSize: "0.88rem" }}>
                      {getT("scoreModeThrows", {}, "Total Throws (1, 2, 3...)")}
                    </span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.8, marginTop: "2px" }}>
                      {getT("scoreModeThrowsDesc", {}, "Track total throw count")}
                    </span>
                  </button>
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
                onClick={handleSaveCustomCourse}
              >
                {getT("customCourseSaveBtn", {}, "Start Round")}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
