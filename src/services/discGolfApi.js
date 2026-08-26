import { DEFAULT_FALLBACK_COURSES, API_CACHE_KEY_PREFIX } from "../constants/gameConstants";

const BASE_URL = "https://io.discgolfapi.com/v1";
const CACHE_EXPIRY_MS = 1000 * 60 * 60 * 24; // 24 hours

// Helper for caching with expiry in localStorage
function getCachedData(key) {
  try {
    const raw = localStorage.getItem(API_CACHE_KEY_PREFIX + key);
    if (!raw) return null;
    const { timestamp, data } = JSON.parse(raw);
    if (Date.now() - timestamp > CACHE_EXPIRY_MS) {
      localStorage.removeItem(API_CACHE_KEY_PREFIX + key);
      return null;
    }
    return data;
  } catch (err) {
    console.warn("Failed to read API cache for", key, err);
    return null;
  }
}

function setCachedData(key, data) {
  try {
    localStorage.setItem(
      API_CACHE_KEY_PREFIX + key,
      JSON.stringify({ timestamp: Date.now(), data })
    );
  } catch (err) {
    console.warn("Failed to write API cache for", key, err);
  }
}

/**
 * Fetch available countries with course counts
 */
export async function fetchCountries() {
  const cacheKey = "countries";
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`${BASE_URL}/countries`, {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const json = await res.json();
    const countries = json.countries || [];
    if (countries.length > 0) {
      setCachedData(cacheKey, countries);
    }
    return countries;
  } catch (err) {
    console.warn("Error fetching countries from DiscGolfAPI:", err);
    return [
      { country_code: "FI", country_name: "Finland", course_count: 185 },
      { country_code: "SE", country_name: "Sweden", course_count: 237 },
      { country_code: "US", country_name: "United States", course_count: 4065 },
      { country_code: "CA", country_name: "Canada", course_count: 1791 },
      { country_code: "EE", country_name: "Estonia", course_count: 53 },
      { country_code: "NO", country_name: "Norway", course_count: 45 },
      { country_code: "DK", country_name: "Denmark", course_count: 32 },
      { country_code: "GB", country_name: "United Kingdom", course_count: 40 }
    ];
  }
}

/**
 * Fetch regions list
 */
export async function fetchRegions() {
  const cacheKey = "regions";
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`${BASE_URL}/regions`, {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const json = await res.json();
    const regions = json.regions || [];
    if (regions.length > 0) {
      setCachedData(cacheKey, regions);
    }
    return regions;
  } catch (err) {
    console.warn("Error fetching regions from DiscGolfAPI:", err);
    return [];
  }
}

/**
 * Fetch courses from API with optional country, region, limit, and offset
 */
export async function fetchCourses({
  country = "",
  region = "",
  limit = 50,
  offset = 0
} = {}) {
  const cacheKey = `courses_${country || "ALL"}_${region || "ALL"}_${limit}_${offset}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams();
    if (country) params.append("country", country);
    if (region) params.append("region", region);
    if (limit) params.append("limit", limit.toString());
    if (offset) params.append("offset", offset.toString());

    const url = `${BASE_URL}/courses?${params.toString()}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const data = await res.json();
    
    if (data && Array.isArray(data.courses)) {
      setCachedData(cacheKey, data);
      return data;
    }
    return { courses: [], total: 0, count: 0 };
  } catch (err) {
    console.warn("Error fetching courses from DiscGolfAPI:", err);
    // Return filtered fallback courses
    const filtered = DEFAULT_FALLBACK_COURSES.filter(
      (c) => !country || c.country_code === country || c.country_code === "INT"
    );
    return {
      courses: filtered,
      total: filtered.length,
      count: filtered.length,
      isOfflineFallback: true
    };
  }
}

/**
 * Fetch detailed single course by ID
 */
export async function fetchCourseById(courseId) {
  const cacheKey = `course_${courseId}`;
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(`${BASE_URL}/courses/${courseId}`, {
      headers: { Accept: "application/json" }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const data = await res.json();
    const course = data.courses && data.courses[0] ? data.courses[0] : null;
    if (course) {
      setCachedData(cacheKey, course);
    }
    return course;
  } catch (err) {
    console.warn("Error fetching course by ID:", err);
    return DEFAULT_FALLBACK_COURSES.find((c) => c.id === courseId) || null;
  }
}

/**
 * Haversine formula to calculate distance in Kilometers between two coordinates
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 == null ||
    lon1 == null ||
    lat2 == null ||
    lon2 == null ||
    isNaN(lat1) ||
    isNaN(lon1) ||
    isNaN(lat2) ||
    isNaN(lon2)
  ) {
    return null;
  }

  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Convert km to miles
 */
export function kmToMiles(km) {
  return km == null ? null : km * 0.621371;
}

/**
 * Request user's geolocation
 */
export function getUserCoordinates() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is not supported by your browser"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy
        });
      },
      (err) => {
        reject(err);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  });
}
