import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
} from "firebase/firestore";
import {
  LiveRider,
  LiveGowesDestination,
  LiveGowesRadioPing,
  NavigationRouteInfo,
} from "@/types/liveGowes";

export const LIVE_RIDERS_COLLECTION = "live_gowes_riders";
export const LIVE_SETTINGS_COLLECTION = "live_gowes_settings";
export const LIVE_RADIO_COLLECTION = "live_gowes_radio";
export const ACTIVE_DESTINATION_DOC_ID = "active_destination";
export const RIDER_STALE_TIMEOUT_MS = 5 * 60 * 1000; // 5 menit

const RIDER_COLORS = [
  "#38BDF8",
  "#F59E0B",
  "#A855F7",
  "#EC4899",
  "#22C55E",
  "#FB7185",
  "#14B8A6",
  "#F97316",
];

/**
 * Menyimpan atau memperbarui posisi live rider di Firestore
 */
export async function upsertLiveRider(rider: LiveRider): Promise<void> {
  const docRef = doc(db, LIVE_RIDERS_COLLECTION, rider.id);
  await setDoc(
    docRef,
    {
      ...rider,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

/**
 * Menghapus rider dari sesi live di Firestore
 */
export async function deleteLiveRider(riderId: string): Promise<void> {
  const docRef = doc(db, LIVE_RIDERS_COLLECTION, riderId);
  await deleteDoc(docRef);
}

/**
 * Berlangganan real-time daftar rider aktif di Firestore
 */
export function subscribeLiveRiders(
  onUpdate: (riders: LiveRider[]) => void
): () => void {
  try {
    const colRef = collection(db, LIVE_RIDERS_COLLECTION);
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const list: LiveRider[] = [];
        snapshot.forEach((d) => {
          const data = d.data();
          if (
            typeof data.lat === "number" &&
            typeof data.lng === "number" &&
            Number.isFinite(data.lat) &&
            Number.isFinite(data.lng)
          ) {
            list.push({
              id: d.id,
              name: typeof data.name === "string" && data.name.trim() ? data.name : "Rider",
              lat: data.lat,
              lng: data.lng,
              accuracy: typeof data.accuracy === "number" ? data.accuracy : null,
              speed: typeof data.speed === "number" ? data.speed : null,
              heading: typeof data.heading === "number" ? data.heading : null,
              color:
                typeof data.color === "string" && data.color
                  ? data.color
                  : getRiderColor(d.id),
              joinedAt:
                typeof data.joinedAt === "string"
                  ? data.joinedAt
                  : new Date().toISOString(),
              updatedAt:
                typeof data.updatedAt === "number" ? data.updatedAt : Date.now(),
            });
          }
        });
        list.sort((a, b) => b.updatedAt - a.updatedAt);
        onUpdate(list);
      },
      (error) => {
        console.warn("Error listening to live_gowes_riders:", error);
      }
    );
    return unsubscribe;
  } catch (err) {
    console.warn("Firestore live_gowes_riders subscription error:", err);
    return () => {};
  }
}

/**
 * Menghapus rider yang sudah tidak aktif melewati batas waktu
 */
export async function clearStaleLiveRiders(
  maxAgeMs: number = RIDER_STALE_TIMEOUT_MS
): Promise<number> {
  const snap = await getDocs(collection(db, LIVE_RIDERS_COLLECTION));
  const now = Date.now();
  const deletePromises: Promise<void>[] = [];

  snap.forEach((d) => {
    const data = d.data();
    const updatedAt = typeof data.updatedAt === "number" ? data.updatedAt : 0;
    if (now - updatedAt > maxAgeMs) {
      deletePromises.push(deleteDoc(doc(db, LIVE_RIDERS_COLLECTION, d.id)));
    }
  });

  await Promise.all(deletePromises);
  return deletePromises.length;
}

/**
 * Menghapus seluruh rider dari koleksi live_gowes_riders
 */
export async function clearAllLiveRiders(): Promise<number> {
  const snap = await getDocs(collection(db, LIVE_RIDERS_COLLECTION));
  const deletePromises: Promise<void>[] = [];
  snap.forEach((d) => {
    deletePromises.push(deleteDoc(doc(db, LIVE_RIDERS_COLLECTION, d.id)));
  });
  await Promise.all(deletePromises);
  return deletePromises.length;
}

/**
 * Mengambil data destinasi gowes aktif dari Firestore
 */
export async function getLiveGowesDestination(): Promise<LiveGowesDestination | null> {
  try {
    const docRef = doc(db, LIVE_SETTINGS_COLLECTION, ACTIVE_DESTINATION_DOC_ID);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    const parsedLat = Number(data.lat);
    const parsedLng = Number(data.lng);
    return {
      isActive: Boolean(data.isActive),
      name: typeof data.name === "string" ? data.name : "",
      address: typeof data.address === "string" ? data.address : "",
      notes: typeof data.notes === "string" ? data.notes : "",
      lat: Number.isFinite(parsedLat) ? parsedLat : 0,
      lng: Number.isFinite(parsedLng) ? parsedLng : 0,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
    };
  } catch (err) {
    console.warn("Gagal mengambil destinasi live gowes:", err);
    return null;
  }
}

/**
 * Menyimpan data destinasi gowes aktif ke Firestore
 */
export async function saveLiveGowesDestination(
  dest: LiveGowesDestination
): Promise<void> {
  const docRef = doc(db, LIVE_SETTINGS_COLLECTION, ACTIVE_DESTINATION_DOC_ID);
  await setDoc(
    docRef,
    {
      isActive: Boolean(dest.isActive),
      name: (dest.name || "").trim(),
      address: (dest.address || "").trim(),
      notes: (dest.notes || "").trim(),
      lat: Number(dest.lat) || 0,
      lng: Number(dest.lng) || 0,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

/**
 * Berlangganan real-time perubahan destinasi gowes aktif
 */
export function subscribeLiveGowesDestination(
  onUpdate: (dest: LiveGowesDestination | null) => void
): () => void {
  try {
    const docRef = doc(db, LIVE_SETTINGS_COLLECTION, ACTIVE_DESTINATION_DOC_ID);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        const data = snap.data();
        const parsedLat = Number(data.lat);
        const parsedLng = Number(data.lng);
        onUpdate({
          isActive: Boolean(data.isActive),
          name: typeof data.name === "string" ? data.name : "",
          address: typeof data.address === "string" ? data.address : "",
          notes: typeof data.notes === "string" ? data.notes : "",
          lat: Number.isFinite(parsedLat) ? parsedLat : 0,
          lng: Number.isFinite(parsedLng) ? parsedLng : 0,
          updatedAt:
            typeof data.updatedAt === "string" ? data.updatedAt : undefined,
        });
      },
      (error) => {
        console.warn("Error listening to live_gowes_settings:", error);
      }
    );
    return unsubscribe;
  } catch (err) {
    console.warn("Firestore live_gowes_settings subscription error:", err);
    return () => {};
  }
}

/**
 * Menghitung jarak Haversine antar dua koordinat (dalam meter)
 */
export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Memformat jarak meter ke teks ringkas ("250 m" / "2.4 km")
 */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "-";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Memformat waktu relatif dari Unix timestamp (ms)
 */
export function formatRelativeTime(
  timestampMs: number,
  nowMs: number = Date.now()
): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 10) return "Baru saja";
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  return `${diffHour} jam lalu`;
}

/**
 * Memilih warna marker deterministik berdasarkan seed string
 */
export function getRiderColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return RIDER_COLORS[hash % RIDER_COLORS.length];
}

/**
 * Parsing string koordinat "lat, lng" (misal dari salinan Google Maps)
 */
export function parseLatLngString(
  input: string
): { lat: number; lng: number } | null {
  if (!input || typeof input !== "string") return null;
  const parts = input.split(",").map((p) => p.trim());
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}

/**
 * Mengambil rute jalan raya dari OSRM dengan fallback garis lurus interpolasi
 */
export async function fetchNavigationRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<NavigationRouteInfo> {
  const straightDistance = calculateDistanceMeters(
    from.lat,
    from.lng,
    to.lat,
    to.lng
  );
  const estimateMinutes = (distMeters: number) =>
    Math.max(1, Math.round((distMeters / 1000 / 18) * 60));

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);

    const data = await res.json();
    const route = data?.routes?.[0];
    const coords: [number, number][] | undefined = route?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const points = coords.map(([lng, lat]) => ({ lat, lng }));
      const distanceMeters =
        typeof route.distance === "number" && Number.isFinite(route.distance)
          ? route.distance
          : straightDistance;
      return {
        points,
        distanceMeters,
        durationMinutes: estimateMinutes(distanceMeters),
        isFallback: false,
      };
    }
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn("OSRM navigation route fallback:", err);
  }

  // Fallback interpolasi 20 titik garis lurus
  const steps = 20;
  const fallbackPoints: { lat: number; lng: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fallbackPoints.push({
      lat: from.lat + (to.lat - from.lat) * t,
      lng: from.lng + (to.lng - from.lng) * t,
    });
  }

  return {
    points: fallbackPoints,
    distanceMeters: straightDistance,
    durationMinutes: estimateMinutes(straightDistance),
    isFallback: true,
  };
}

/**
 * Mengirim Quick Radio Ping ke sesama rider Live Gowes
 */
export async function sendLiveRadioPing(input: {
  riderId: string;
  riderName: string;
  color: string;
  text: string;
}): Promise<void> {
  await addDoc(collection(db, LIVE_RADIO_COLLECTION), {
    riderId: input.riderId,
    riderName: input.riderName.trim().slice(0, 32),
    color: input.color,
    text: input.text.trim().slice(0, 60),
    createdAt: Date.now(),
  });
}

/**
 * Berlangganan real-time Quick Radio Ping terbaru
 */
export function subscribeLiveRadioPings(
  onUpdate: (pings: LiveGowesRadioPing[]) => void
): () => void {
  try {
    const q = query(
      collection(db, LIVE_RADIO_COLLECTION),
      orderBy("createdAt", "desc"),
      limit(10)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: LiveGowesRadioPing[] = [];
        snap.forEach((d) => {
          const data = d.data();
          if (typeof data.text === "string" && typeof data.createdAt === "number") {
            list.push({
              id: d.id,
              riderId: typeof data.riderId === "string" ? data.riderId : "",
              riderName:
                typeof data.riderName === "string" ? data.riderName : "Rider",
              color: typeof data.color === "string" ? data.color : "#F5C518",
              text: data.text,
              createdAt: data.createdAt,
            });
          }
        });
        onUpdate(list);
      },
      (err) => {
        console.warn("Error listening to live_gowes_radio:", err);
      }
    );
  } catch (err) {
    console.warn("Firestore live_gowes_radio subscription error:", err);
    return () => {};
  }
}

/**
 * Escape karakter HTML untuk keamanan injeksi string ke Leaflet divIcon
 */
export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
