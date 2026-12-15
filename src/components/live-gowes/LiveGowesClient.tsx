"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import Header from "@/components/layout/Header";
import { ProfileData } from "@/types/profile";
import {
  LiveRider,
  LiveGowesDestination,
  LiveGowesRadioPing,
  GtaFeedItem,
  NavigationTarget,
  NavigationRouteInfo,
} from "@/types/liveGowes";
import {
  RIDER_STALE_TIMEOUT_MS,
  upsertLiveRider,
  deleteLiveRider,
  subscribeLiveRiders,
  subscribeLiveGowesDestination,
  sendLiveRadioPing,
  subscribeLiveRadioPings,
  calculateDistanceMeters,
  formatDistance,
  formatRelativeTime,
  getRiderColor,
  fetchNavigationRoute,
} from "@/lib/liveGowesService";
import {
  GANG_TERRITORIES,
  findTerritoryAtPoint,
} from "@/lib/gangTerritories";
import {
  playGtaMenuTick,
  playGtaWaypointSound,
  playGtaClearSound,
  playGtaTerritorySound,
  playGtaMissionPassedSound,
  playGtaRadioSound,
} from "@/lib/gtaAudio";

const RADIO_PRESETS = [
  { text: "Tunggu dulu", color: "#F5C518" },
  { text: "Kendala / Ban bocor", color: "#EF4444" },
  { text: "Ngopi / Istirahat", color: "#22C55E" },
  { text: "Gas lanjut!", color: "#38BDF8" },
];

import type { LiveMapStyle } from "./LiveGowesMap";

const LiveGowesMap = dynamic(() => import("./LiveGowesMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#0A0A0A] text-gray-400 font-mono text-xs">
      Memuat peta live gowes...
    </div>
  ),
});

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  released?: boolean;
}

export default function LiveGowesClient({ profile }: { profile: ProfileData }) {
  const [nameInput, setNameInput] = useState("");
  const [riderId, setRiderId] = useState("");
  const [joinedAt, setJoinedAt] = useState("");
  const [hasJoined, setHasJoined] = useState(false);

  const [isRequestingGps, setIsRequestingGps] = useState(false);
  const [isAutoJoining, setIsAutoJoining] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [isSavingRename, setIsSavingRename] = useState(false);

  const [myPosition, setMyPosition] = useState<{
    lat: number;
    lng: number;
    accuracy?: number | null;
    speed?: number | null;
    heading?: number | null;
  } | null>(null);

  const [allRiders, setAllRiders] = useState<LiveRider[]>([]);
  const [destination, setDestination] = useState<LiveGowesDestination | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [navTarget, setNavTarget] = useState<NavigationTarget>(null);
  const [navRoute, setNavRoute] = useState<NavigationRouteInfo | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [fitRouteNonce, setFitRouteNonce] = useState(0);

  const [mapStyle, setMapStyle] = useState<LiveMapStyle>("gtav");
  const [showTerritories, setShowTerritories] = useState(true);
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [isFollowingMe, setIsFollowingMe] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNavbar, setShowNavbar] = useState(false);
  const [isRiderListOpen, setIsRiderListOpen] = useState(false);
  const [isRadioMenuOpen, setIsRadioMenuOpen] = useState(false);
  const [radioCooldownUntil, setRadioCooldownUntil] = useState(0);
  const [gtaFeed, setGtaFeed] = useState<GtaFeedItem[]>([]);
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const [focusCommand, setFocusCommand] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null>(null);

  const mapSectionRef = useRef<HTMLElement>(null);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const lastWriteTimeRef = useRef<number>(0);
  const lastWriteCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastRouteTimeRef = useRef<number>(0);
  const lastRouteEndpointsRef = useRef<{
    fromLat: number;
    fromLng: number;
    toLat: number;
    toLng: number;
  } | null>(null);
  const hasJoinedRef = useRef(false);
  const riderIdRef = useRef("");
  const prevDestSigRef = useRef<string | null>(null);
  const hasAutoRoutedDestRef = useRef(false);
  const hasActiveDestinationRef = useRef(false);
  const lastTerritoryIdRef = useRef<string | null>(null);
  const hasArrivedDestRef = useRef<string | null>(null);
  const prevActiveRidersMapRef = useRef<Map<string, LiveRider> | null>(null);
  const seenRadioIdsRef = useRef<Set<string> | null>(null);

  const pushGtaFeed = useCallback((text: string, accentColor: string = "#FFFFFF") => {
    const now = Date.now();
    const item: GtaFeedItem = {
      id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
      text,
      accentColor,
      createdAt: now,
    };
    setGtaFeed((prev) => [...prev.slice(-3), item]);
    setTimeout(() => {
      setGtaFeed((prev) => prev.filter((f) => f.id !== item.id));
    }, 6000);
  }, []);

  // Load saved sound preference
  useEffect(() => {
    try {
      const savedSound = localStorage.getItem("tibatiba_live_sound");
      if (savedSound === "0") {
        setIsSoundEnabled(false);
      }
    } catch {
      // ignore
    }
  }, []);

  const currentTerritory = useMemo(() => {
    if (!myPosition) return null;
    return findTerritoryAtPoint(myPosition.lat, myPosition.lng);
  }, [myPosition]);

  useEffect(() => {
    hasJoinedRef.current = hasJoined;
  }, [hasJoined]);

  useEffect(() => {
    riderIdRef.current = riderId;
  }, [riderId]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Reusable GPS + Firestore join starter (dipakai manual submit & auto-rejoin saat refresh)
  const startLiveSession = useCallback(
    (cleanName: string, activeId: string, isAuto: boolean) => {
      if (!navigator.geolocation) {
        setIsAutoJoining(false);
        setIsRequestingGps(false);
        setGpsError(
          "Browser kamu tidak mendukung GPS/lokasi. Gunakan Chrome atau Safari terbaru."
        );
        return;
      }

      setGpsError(null);
      if (isAuto) {
        setIsAutoJoining(true);
      } else {
        setIsRequestingGps(true);
      }

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const acc = pos.coords.accuracy ?? null;
          const speed = pos.coords.speed ?? null;
          const heading = pos.coords.heading ?? null;
          const nowIso = new Date().toISOString();

          try {
            localStorage.setItem("tibatiba_live_name", cleanName);
            localStorage.setItem("tibatiba_live_rider_id", activeId);
            sessionStorage.removeItem("tibatiba_live_exited");
          } catch {
            // ignore
          }

          try {
            await upsertLiveRider({
              id: activeId,
              name: cleanName,
              lat,
              lng,
              accuracy: acc,
              speed,
              heading,
              color: getRiderColor(activeId),
              joinedAt: nowIso,
              updatedAt: Date.now(),
            });
            lastWriteTimeRef.current = Date.now();
            lastWriteCoordsRef.current = { lat, lng };
            setRiderId(activeId);
            setJoinedAt(nowIso);
            setMyPosition({ lat, lng, accuracy: acc, speed, heading });
            setHasJoined(true);
            if (!hasActiveDestinationRef.current) {
              setFocusCommand({ lat, lng, zoom: 15, nonce: Date.now() });
            }

            // Kirim log ke Telegram (sekali per sesi tab, tidak spam saat refresh)
            let alreadyNotified = false;
            try {
              alreadyNotified =
                sessionStorage.getItem("tibatiba_live_notified") === "1";
              if (!alreadyNotified) {
                sessionStorage.setItem("tibatiba_live_notified", "1");
              }
            } catch {
              // ignore
            }
            if (!alreadyNotified) {
              fetch("/api/live-gowes/notify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: cleanName,
                  lat,
                  lng,
                  accuracy: acc,
                  riderId: activeId,
                }),
              }).catch(() => {});
            }
          } catch (err) {
            console.error("Gagal bergabung live gowes:", err);
            setGpsError(
              "Gagal terhubung ke server lokasi. Periksa koneksi internet lalu coba lagi."
            );
          } finally {
            setIsRequestingGps(false);
            setIsAutoJoining(false);
          }
        },
        (err) => {
          setIsRequestingGps(false);
          setIsAutoJoining(false);
          if (err.code === 1) {
            setGpsError(
              "Akses GPS ditolak. Izinkan akses lokasi di browser (ikon gembok/pengaturan situs) agar posisimu tampil akurat."
            );
          } else if (err.code === 2) {
            setGpsError(
              "Lokasi tidak ditemukan. Pastikan GPS/Location Service di HP kamu aktif."
            );
          } else if (err.code === 3) {
            setGpsError(
              "Waktu pencarian GPS habis. Coba pindah ke area terbuka lalu tekan tombol lagi."
            );
          } else {
            setGpsError("Gagal mendapatkan lokasi GPS. Silakan coba lagi.");
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 5000,
        }
      );
    },
    []
  );

  // Load saved name/id from localStorage and auto-rejoin on refresh
  useEffect(() => {
    try {
      const savedName = (localStorage.getItem("tibatiba_live_name") || "").trim();
      let storedId =
        localStorage.getItem("tibatiba_live_rider_id") ||
        sessionStorage.getItem("tibatiba_live_rider_id");
      if (!storedId) {
        storedId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `rider_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        localStorage.setItem("tibatiba_live_rider_id", storedId);
      } else {
        localStorage.setItem("tibatiba_live_rider_id", storedId);
      }
      setRiderId(storedId);

      const exited = sessionStorage.getItem("tibatiba_live_exited") === "1";
      if (savedName) {
        setNameInput(savedName);
        if (!exited) {
          startLiveSession(savedName, storedId, true);
        }
      }
    } catch {
      setRiderId(`rider_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    }
  }, [startLiveSession]);

  // Notify joined user when admin updates or activates destination
  useEffect(() => {
    const sig = destination
      ? `${destination.isActive}|${destination.name}|${destination.lat}|${destination.lng}`
      : "none";

    if (prevDestSigRef.current === null) {
      prevDestSigRef.current = sig;
      return;
    }

    if (prevDestSigRef.current !== sig) {
      prevDestSigRef.current = sig;
      if (
        hasJoined &&
        destination?.isActive &&
        (destination.lat !== 0 || destination.lng !== 0)
      ) {
        showToast(`🏁 Destinasi diperbarui: ${destination.name || "Destinasi Gowes"}`);
      }
    }
  }, [destination, hasJoined, showToast]);

  // Real-time Firestore listeners (active even before joining)
  useEffect(() => {
    const unsubRiders = subscribeLiveRiders(setAllRiders);
    const unsubDest = subscribeLiveGowesDestination(setDestination);
    const tick = setInterval(() => setNowMs(Date.now()), 10000);

    return () => {
      unsubRiders();
      unsubDest();
      clearInterval(tick);
    };
  }, []);

  // Active riders filtered by 5-minute timeout
  const activeRiders = useMemo(() => {
    return allRiders.filter((r) => nowMs - r.updatedAt <= RIDER_STALE_TIMEOUT_MS);
  }, [allRiders, nowMs]);

  const sortedOtherRiders = useMemo(() => {
    const others = activeRiders.filter((r) => r.id !== riderId);
    if (!myPosition) return others;
    return [...others].sort((a, b) => {
      const distA = calculateDistanceMeters(
        myPosition.lat,
        myPosition.lng,
        a.lat,
        a.lng
      );
      const distB = calculateDistanceMeters(
        myPosition.lat,
        myPosition.lng,
        b.lat,
        b.lng
      );
      return distA - distB;
    });
  }, [activeRiders, riderId, myPosition]);

  const hasActiveDestination = Boolean(
    destination?.isActive &&
    typeof destination.lat === "number" &&
    typeof destination.lng === "number" &&
    (destination.lat !== 0 || destination.lng !== 0)
  );

  useEffect(() => {
    hasActiveDestinationRef.current = hasActiveDestination;
  }, [hasActiveDestination]);

  // GTA Online style feed: "<Nama> gabung gowes" / "<Nama> selesai gowes"
  useEffect(() => {
    if (!hasJoined) {
      prevActiveRidersMapRef.current = null;
      return;
    }

    const currentMap = new Map<string, LiveRider>();
    activeRiders.forEach((r) => currentMap.set(r.id, r));

    if (prevActiveRidersMapRef.current === null) {
      prevActiveRidersMapRef.current = currentMap;
      return;
    }

    const prevMap = prevActiveRidersMapRef.current;

    currentMap.forEach((rider, id) => {
      if (!prevMap.has(id)) {
        pushGtaFeed(`${rider.name} gabung gowes`, rider.color || "#22C55E");
        if (id !== riderId && isSoundEnabled) {
          playGtaMenuTick();
        }
      }
    });

    prevMap.forEach((oldRider, id) => {
      if (!currentMap.has(id)) {
        pushGtaFeed(`${oldRider.name} selesai gowes`, "#868B96");
      }
    });

    prevActiveRidersMapRef.current = currentMap;
  }, [hasJoined, activeRiders, riderId, isSoundEnabled, pushGtaFeed]);

  // Subscribe to Quick Radio Pings from riders
  useEffect(() => {
    if (!hasJoined) {
      seenRadioIdsRef.current = null;
      return;
    }

    const unsubRadio = subscribeLiveRadioPings((pings: LiveGowesRadioPing[]) => {
      if (seenRadioIdsRef.current === null) {
        const initSet = new Set<string>();
        const now = Date.now();
        pings.forEach((p) => {
          initSet.add(p.id);
          if (now - p.createdAt <= 15000) {
            pushGtaFeed(`${p.riderName}: "${p.text}"`, p.color);
          }
        });
        seenRadioIdsRef.current = initSet;
        return;
      }

      const seen = seenRadioIdsRef.current;
      const newOnes = pings.filter((p) => !seen.has(p.id)).reverse();
      newOnes.forEach((p) => {
        seen.add(p.id);
        if (Date.now() - p.createdAt <= 45000) {
          pushGtaFeed(`${p.riderName}: "${p.text}"`, p.color);
          if (isSoundEnabled) {
            playGtaRadioSound();
          }
        }
      });
    });

    return () => unsubRadio();
  }, [hasJoined, isSoundEnabled, pushGtaFeed]);

  const handleSendRadioPing = async (preset: { text: string; color: string }) => {
    const now = Date.now();
    if (now < radioCooldownUntil) {
      showToast("Tunggu sebentar sebelum kirim radio lagi.");
      return;
    }
    setIsRadioMenuOpen(false);
    setRadioCooldownUntil(now + 3000);
    if (isSoundEnabled) playGtaRadioSound();
    try {
      await sendLiveRadioPing({
        riderId: riderId || "anon",
        riderName: nameInput.trim() || "Rider",
        color: preset.color,
        text: preset.text,
      });
    } catch {
      showToast("Gagal mengirim pesan radio.");
    }
  };

  // Notify + play GTA San Andreas chime when entering a gang territory
  useEffect(() => {
    if (!hasJoined || !currentTerritory) {
      if (!currentTerritory) {
        lastTerritoryIdRef.current = null;
      }
      return;
    }

    if (lastTerritoryIdRef.current !== currentTerritory.id) {
      const isInitialEntry = lastTerritoryIdRef.current === null;
      lastTerritoryIdRef.current = currentTerritory.id;
      showToast(
        `Wilayah ${currentTerritory.name} (${currentTerritory.gangName})`
      );
      if (!isInitialEntry && isSoundEnabled) {
        playGtaTerritorySound();
      }
    }
  }, [hasJoined, currentTerritory, isSoundEnabled, showToast]);

  // Play Mission Passed chime when arriving within 50m of active destination
  useEffect(() => {
    if (!hasJoined || !myPosition || !hasActiveDestination || !destination) return;
    const dist = calculateDistanceMeters(
      myPosition.lat,
      myPosition.lng,
      destination.lat,
      destination.lng
    );
    if (dist <= 50 && hasArrivedDestRef.current !== destination.name) {
      hasArrivedDestRef.current = destination.name;
      showToast(`DESTINASI TERCAPAI: ${destination.name}`);
      if (isSoundEnabled) {
        playGtaMissionPassedSound();
      }
    }
  }, [
    hasJoined,
    myPosition,
    hasActiveDestination,
    destination,
    isSoundEnabled,
    showToast,
  ]);

  // Release wake lock helper
  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
    }
    setIsWakeLockActive(false);
  }, []);

  // Toggle Fullscreen (hybrid native Fullscreen API + fixed viewport fallback for iOS Safari)
  const handleToggleFullscreen = async () => {
    const el = mapSectionRef.current as
      | (HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;

    if (!isFullscreen) {
      setIsFullscreen(true);
      if (el) {
        try {
          if (typeof el.requestFullscreen === "function") {
            await el.requestFullscreen();
          } else if (typeof el.webkitRequestFullscreen === "function") {
            await el.webkitRequestFullscreen();
          }
        } catch {
          // Fallback fixed inset-0 tetap aktif untuk iOS Safari / browser tanpa Fullscreen API
        }
      }
    } else {
      setIsFullscreen(false);
    setShowNavbar(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
    }
  };

  // Sync native fullscreenchange, Escape key, and body scroll lock
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
    setShowNavbar(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
    setShowNavbar(false);
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("keydown", handleKeyDown);

    if (isFullscreen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isFullscreen]);

  // Toggle Wake Lock
  const handleToggleWakeLock = async () => {
    if (isWakeLockActive) {
      await releaseWakeLock();
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    setIsFullscreen(false);
    setShowNavbar(false);
      showToast("Layar nyala otomatis dimatikan.");
      return;
    }
    try {
      const navAny = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (!navAny.wakeLock) {
        showToast("Browser ini belum mendukung fitur jaga layar tetap menyala.");
        return;
      }
      const sentinel = await navAny.wakeLock.request("screen");
      wakeLockRef.current = sentinel;
      setIsWakeLockActive(true);
      showToast("Layar dijaga tetap menyala selama gowes.");
    } catch {
      showToast("Tidak dapat mengaktifkan jaga layar menyala.");
    }
  };

  // Start watching GPS after joining
  useEffect(() => {
    if (!hasJoined || !riderId) return;

    if (!navigator.geolocation) {
      setGpsError("Perangkat/browser ini tidak mendukung GPS.");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        const nextAcc = pos.coords.accuracy ?? null;
        const nextSpeed = pos.coords.speed ?? null;
        const nextHeading = pos.coords.heading ?? null;

        setMyPosition({
          lat: nextLat,
          lng: nextLng,
          accuracy: nextAcc,
          speed: nextSpeed,
          heading: nextHeading,
        });
        setGpsError(null);

        const now = Date.now();
        const elapsed = now - lastWriteTimeRef.current;
        const movedMeters = lastWriteCoordsRef.current
          ? calculateDistanceMeters(
            lastWriteCoordsRef.current.lat,
            lastWriteCoordsRef.current.lng,
            nextLat,
            nextLng
          )
          : Infinity;

        if ((elapsed >= 4000 && movedMeters >= 8) || elapsed >= 25000) {
          lastWriteTimeRef.current = now;
          lastWriteCoordsRef.current = { lat: nextLat, lng: nextLng };
          upsertLiveRider({
            id: riderId,
            name: nameInput.trim(),
            lat: nextLat,
            lng: nextLng,
            accuracy: nextAcc,
            speed: nextSpeed,
            heading: nextHeading,
            color: getRiderColor(riderId),
            joinedAt: joinedAt || new Date().toISOString(),
            updatedAt: now,
          }).catch((err) => {
            console.warn("Gagal memperbarui lokasi ke Firestore:", err);
          });
        }
      },
      (err) => {
        if (err.code === 1) {
          setGpsError(
            "Izin lokasi dicabut. Aktifkan kembali izin GPS di pengaturan browser."
          );
        } else if (err.code === 2) {
          setGpsError("Sinyal GPS tidak tersedia sementara.");
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 3000,
      }
    );

    watchIdRef.current = watchId;

    return () => {
      navigator.geolocation.clearWatch(watchId);
      watchIdRef.current = null;
    };
  }, [hasJoined, riderId, nameInput, joinedAt]);

  // Cleanup on pagehide / unmount
  useEffect(() => {
    const handleLeaveCleanup = () => {
      if (hasJoinedRef.current && riderIdRef.current) {
        deleteLiveRider(riderIdRef.current).catch(() => { });
      }
    };
    window.addEventListener("pagehide", handleLeaveCleanup);
    return () => {
      window.removeEventListener("pagehide", handleLeaveCleanup);
      if (hasJoinedRef.current && riderIdRef.current) {
        deleteLiveRider(riderIdRef.current).catch(() => { });
      }
      releaseWakeLock();
    };
  }, [releaseWakeLock]);

  // Join handler: verify Name + GPS permission
  const handleJoinGowes = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setGpsError("Nama wajib diisi sebelum masuk peta live.");
      return;
    }
    const activeId =
      riderId ||
      `rider_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    startLiveSession(cleanName, activeId, false);
  };

  // Exit live gowes
  const handleLeaveGowes = async () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    await releaseWakeLock();
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    setIsFullscreen(false);
    setShowNavbar(false);
    try {
      sessionStorage.setItem("tibatiba_live_exited", "1");
      sessionStorage.removeItem("tibatiba_live_notified");
    } catch {
      // ignore
    }
    if (riderId) {
      try {
        await deleteLiveRider(riderId);
      } catch {
        // ignore
      }
    }
    hasAutoRoutedDestRef.current = false;
    setHasJoined(false);
    setNavTarget(null);
    setNavRoute(null);
    setIsRiderListOpen(false);
  };

  // Rename handlers
  const handleOpenRenameModal = () => {
    setRenameDraft(nameInput.trim());
    setIsRiderListOpen(false);
    setIsRenameModalOpen(true);
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameDraft.trim().slice(0, 32);
    if (!trimmed) return;

    setIsSavingRename(true);
    try {
      setNameInput(trimmed);
      try {
        localStorage.setItem("tibatiba_live_name", trimmed);
      } catch {
        // ignore
      }

      if (riderId && myPosition) {
        await upsertLiveRider({
          id: riderId,
          name: trimmed,
          lat: myPosition.lat,
          lng: myPosition.lng,
          accuracy: myPosition.accuracy ?? null,
          speed: myPosition.speed ?? null,
          heading: myPosition.heading ?? null,
          color: getRiderColor(riderId),
          joinedAt: joinedAt || new Date().toISOString(),
          updatedAt: Date.now(),
        });
      }
      setIsRenameModalOpen(false);
      showToast(`Nama diubah menjadi "${trimmed}"`);
    } catch {
      showToast("Gagal memperbarui nama. Coba lagi.");
    } finally {
      setIsSavingRename(false);
    }
  };

  // Fetch route helper
  const triggerRouteFetch = useCallback(
    async (
      from: { lat: number; lng: number },
      to: { lat: number; lng: number },
      shouldFitBounds: boolean
    ) => {
      setIsRouting(true);
      try {
        const route = await fetchNavigationRoute(from, to);
        setNavRoute(route);
        lastRouteTimeRef.current = Date.now();
        lastRouteEndpointsRef.current = {
          fromLat: from.lat,
          fromLng: from.lng,
          toLat: to.lat,
          toLng: to.lng,
        };
        if (shouldFitBounds) {
          setFitRouteNonce((n) => n + 1);
        }
      } finally {
        setIsRouting(false);
      }
    },
    []
  );

  // Tap another rider on map or drawer -> route to that rider
  const handleSelectRider = useCallback(
    (rider: LiveRider) => {
      if (!myPosition) return;
      if (isSoundEnabled) playGtaWaypointSound();
      setIsFollowingMe(false);
      setNavTarget({ type: "rider", riderId: rider.id });
      setIsRiderListOpen(false);
      triggerRouteFetch(
        { lat: myPosition.lat, lng: myPosition.lng },
        { lat: rider.lat, lng: rider.lng },
        true
      );
    },
    [myPosition, isSoundEnabled, triggerRouteFetch]
  );

  // Tap destination pin or destination button -> route to destination
  const handleSelectDestination = useCallback(() => {
    if (!myPosition || !hasActiveDestination || !destination) return;
    if (isSoundEnabled) playGtaWaypointSound();
    setIsFollowingMe(false);
    setNavTarget({ type: "destination" });
    setIsRiderListOpen(false);
    triggerRouteFetch(
      { lat: myPosition.lat, lng: myPosition.lng },
      { lat: destination.lat, lng: destination.lng },
      true
    );
  }, [
    myPosition,
    hasActiveDestination,
    destination,
    isSoundEnabled,
    triggerRouteFetch,
  ]);

  // Current resolved target object
  const activeTrackedRider = useMemo(() => {
    if (navTarget?.type !== "rider") return null;
    return activeRiders.find((r) => r.id === navTarget.riderId) || null;
  }, [navTarget, activeRiders]);

  // Clear route if tracked rider left/went stale
  useEffect(() => {
    if (navTarget?.type === "rider" && !activeTrackedRider) {
      setNavTarget(null);
      setNavRoute(null);
      showToast("Rider yang dituju sudah keluar dari sesi live.");
    }
  }, [navTarget, activeTrackedRider, showToast]);

  // Clear route if admin deactivated destination
  useEffect(() => {
    if (navTarget?.type === "destination" && !hasActiveDestination) {
      setNavTarget(null);
      setNavRoute(null);
      showToast("Destinasi gowes dinonaktifkan oleh admin.");
    }
  }, [navTarget, hasActiveDestination, showToast]);

  // Live auto-refresh route when myPosition or target rider moves >= 30m (throttled 8s)
  useEffect(() => {
    if (!navTarget || !myPosition) return;

    const targetCoords =
      navTarget.type === "rider"
        ? activeTrackedRider
          ? { lat: activeTrackedRider.lat, lng: activeTrackedRider.lng }
          : null
        : hasActiveDestination && destination
          ? { lat: destination.lat, lng: destination.lng }
          : null;

    if (!targetCoords) return;

    const prev = lastRouteEndpointsRef.current;
    if (!prev) return;

    const movedFrom = calculateDistanceMeters(
      prev.fromLat,
      prev.fromLng,
      myPosition.lat,
      myPosition.lng
    );
    const movedTo = calculateDistanceMeters(
      prev.toLat,
      prev.toLng,
      targetCoords.lat,
      targetCoords.lng
    );

    // Jika admin mengubah koordinat destinasi saat user sedang menavigasi ke destinasi, perbarui jalur seketika
    if (navTarget.type === "destination" && movedTo >= 1) {
      triggerRouteFetch(
        { lat: myPosition.lat, lng: myPosition.lng },
        targetCoords,
        true
      );
      return;
    }

    const now = Date.now();
    if (now - lastRouteTimeRef.current < 8000) return;

    if (movedFrom >= 30 || movedTo >= 30) {
      triggerRouteFetch(
        { lat: myPosition.lat, lng: myPosition.lng },
        targetCoords,
        false
      );
    }
  }, [
    navTarget,
    myPosition,
    activeTrackedRider,
    hasActiveDestination,
    destination,
    triggerRouteFetch,
  ]);

  // Otomatis arahkan ke destinasi aktif saat halaman live gowes pertama kali dibuka
  useEffect(() => {
    if (
      hasJoined &&
      myPosition &&
      hasActiveDestination &&
      destination &&
      !hasAutoRoutedDestRef.current &&
      !navTarget
    ) {
      hasAutoRoutedDestRef.current = true;
      setNavTarget({ type: "destination" });
      triggerRouteFetch(
        { lat: myPosition.lat, lng: myPosition.lng },
        { lat: destination.lat, lng: destination.lng },
        true
      );
    }
  }, [
    hasJoined,
    myPosition,
    hasActiveDestination,
    destination,
    navTarget,
    triggerRouteFetch,
  ]);

  const handleToggleNavbar = async () => {
    if (isFullscreen) {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // ignore
        }
      }
      setShowNavbar(true);
      return;
    }
    setShowNavbar((prev) => !prev);
  };

  // Pre-Join Gate Screen
  if (!hasJoined) {
    if (isAutoJoining) {
      return (
        <>
          <Header profile={profile} />
          <main className="flex-1 flex flex-col">
            <section className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16 relative overflow-hidden">
              <div className="w-full max-w-sm bg-[#0B0D13] border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-4">
                <div className="w-10 h-10 border-2 border-[#C44341] border-t-transparent rounded-full animate-spin mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">
                    Menghubungkan GPS sebagai &ldquo;{nameInput}&rdquo;...
                  </p>
                  <p className="text-xs font-mono text-gray-400">
                    Memuat lokasi aktual &amp; destinasi gowes
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAutoJoining(false);
                    try {
                      sessionStorage.setItem("tibatiba_live_exited", "1");
                    } catch {
                      // ignore
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-mono text-gray-300 cursor-pointer"
                >
                  Batal / Ganti Nama
                </button>
              </div>
            </section>
          </main>
        </>
      );
    }

    return (
      <>
        <Header profile={profile} />
        <main className="flex-1 flex flex-col">
          <section className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16 relative overflow-hidden">
        <div className="w-full max-w-md bg-[#0B0D13] border border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 relative z-10">
          <div className="space-y-3 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-300">
              <span
                className={`w-2 h-2 rounded-full ${
                  activeRiders.length > 0 ? "bg-emerald-400" : "bg-gray-500"
                }`}
              />
              <span>{activeRiders.length} Rider Sedang Live</span>
            </div>

            <h1
              className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white"
              style={{ fontFamily: "var(--font-display)" }}
            >
              LIVE GOWES <span className="text-[#C44341]">TIBA-TIBA CYCLING</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-400 leading-relaxed">
              Pantau lokasi teman gowes secara real-time di peta, tap rider untuk
              melihat jalur ke posisinya, atau arahkan rute ke destinasi gowes.
            </p>
          </div>

          {hasActiveDestination && destination && (
            <div className="p-3.5 rounded-xl bg-[#C44341]/10 border border-[#C44341]/35 flex items-start gap-3">
              <span className="text-lg shrink-0">🏁</span>
              <div className="min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#ff8a88] block">
                  Destinasi Gowes Aktif
                </span>
                <p className="text-sm font-bold text-white truncate">
                  {destination.name}
                </p>
                {destination.address && (
                  <p className="text-[11px] text-gray-400 truncate">
                    {destination.address}
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleJoinGowes} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="live-rider-name"
                className="text-xs font-mono uppercase tracking-wider text-gray-300 font-bold block"
              >
                Nama Kamu *
              </label>
              <input
                id="live-rider-name"
                type="text"
                required
                maxLength={32}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-black/70 border border-white/20 focus:border-[#C44341] text-white text-sm placeholder-gray-500 outline-none transition-colors"
              />
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] font-mono text-gray-300 space-y-1">
              <p className="font-bold text-white">📍 Wajib Akses GPS / Lokasi</p>
              <p className="text-gray-400">
                Setelah menekan tombol mulai, browser akan meminta izin lokasi agar
                posisi kamu tampil aktual di peta bersama peserta lain.
              </p>
            </div>

            {gpsError && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-200 font-mono">
                ⚠️ {gpsError}
              </div>
            )}

            <button
              type="submit"
              disabled={isRequestingGps}
              className="w-full py-3.5 px-4 rounded-xl bg-[#C44341] hover:bg-[#A93434] disabled:opacity-60 text-white font-black uppercase tracking-wider text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-lg"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {isRequestingGps ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Mengambil Lokasi GPS...</span>
                </>
              ) : (
                <span>📍 Izinkan GPS &amp; Mulai Gowes</span>
              )}
            </button>
          </form>
        </div>
      </section>
        </main>
      </>
    );
  }

  const navTargetCoords =
    navTarget?.type === "rider" && activeTrackedRider
      ? { lat: activeTrackedRider.lat, lng: activeTrackedRider.lng }
      : navTarget?.type === "destination" && hasActiveDestination && destination
        ? { lat: destination.lat, lng: destination.lng }
        : null;

  const handleCycleMapStyle = () => {
    if (isSoundEnabled) playGtaMenuTick();
    setMapStyle((prev) =>
      prev === "gtav" ? "satellite" : prev === "satellite" ? "light" : "gtav"
    );
  };

  const handleToggleTerritories = () => {
    if (isSoundEnabled) playGtaMenuTick();
    setShowTerritories((prev) => !prev);
  };

  const handleToggleSound = () => {
    setIsSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tibatiba_live_sound", next ? "1" : "0");
      } catch {
        // ignore
      }
      if (next) {
        playGtaMenuTick();
      }
      return next;
    });
  };

  const handleToggleFollow = () => {
    if (isSoundEnabled) playGtaMenuTick();
    setIsFollowingMe((prev) => {
      const next = !prev;
      if (next && myPosition) {
        setFocusCommand({
          lat: myPosition.lat,
          lng: myPosition.lng,
          zoom: 16,
          nonce: Date.now(),
        });
      }
      return next;
    });
  };

  const mapStyleLabel =
    mapStyle === "gtav"
      ? "GTA Atlas"
      : mapStyle === "satellite"
        ? "Satelit"
        : "Siang";

  // Active Live Map View
  return (
    <>
      {showNavbar && !isFullscreen && <Header profile={profile} />}
      <main className="flex-1 flex flex-col">
        <section
          ref={mapSectionRef}
          className={
            isFullscreen
              ? "fixed inset-0 z-[100] w-screen h-[100dvh] bg-[#0A0A0A] overflow-hidden"
              : showNavbar
                ? "relative w-full h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-5rem)] bg-[#0A0A0A] overflow-hidden"
                : "relative w-full h-[100dvh] bg-[#0A0A0A] overflow-hidden"
          }
        >
          <LiveGowesMap
            myPosition={myPosition}
            myName={nameInput.trim()}
            myRiderId={riderId}
            riders={activeRiders}
            destination={destination}
            navTarget={navTarget}
            navRoute={navRoute}
            mapStyle={mapStyle}
            showTerritories={showTerritories}
            isFullscreen={isFullscreen}
            showNavbar={showNavbar}
            isFollowingMe={isFollowingMe}
            focusCommand={focusCommand}
            fitRouteNonce={fitRouteNonce}
            onSelectRider={handleSelectRider}
            onSelectDestination={handleSelectDestination}
            onUserDragMap={() => setIsFollowingMe(false)}
          />

          {/* Top Floating GTA V HUD Bar */}
          <div className="absolute top-3 left-3 right-3 z-20 pointer-events-none flex flex-wrap items-start justify-between gap-2">
            {/* Left: Blip Legend + Active Objective */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isSoundEnabled) playGtaMenuTick();
                  setIsRiderListOpen((prev) => !prev);
                }}
                className="px-3 py-2 rounded-[2px] bg-black/85 border border-white/25 hover:border-white text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer transition-colors"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    activeRiders.length > 0 ? "bg-emerald-400" : "bg-gray-500"
                  }`}
                />
                <span>Blips ({activeRiders.length})</span>
                <span className="text-gray-400 text-[10px]">
                  {isRiderListOpen ? "▲" : "▼"}
                </span>
              </button>

              {hasActiveDestination && destination && (
                <button
                  type="button"
                  onClick={() => {
                    if (navTarget?.type === "destination") {
                      setNavTarget(null);
                      setNavRoute(null);
                    } else {
                      handleSelectDestination();
                    }
                  }}
                  className={`px-3 py-2 rounded-[2px] border text-xs font-mono font-bold flex items-center gap-2 shadow-lg cursor-pointer transition-colors ${
                    navTarget?.type === "destination"
                      ? "bg-black/90 border-[#F5C518] text-white"
                      : "bg-black/85 border-white/25 hover:border-[#F5C518] text-white"
                  }`}
                >
                  <span className="w-2.5 h-2.5 bg-[#F5C518] border border-black shrink-0" />
                  <span className="max-w-[140px] sm:max-w-[220px] truncate uppercase tracking-wide">
                    {destination.name}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-black uppercase ${
                      navTarget?.type === "destination"
                        ? "bg-[#F5C518] text-black"
                        : "bg-white/15 text-[#F5C518]"
                    }`}
                  >
                    {navTarget?.type === "destination" ? "Tujuan" : "Arahkan"}
                  </span>
                </button>
              )}
            </div>

            {/* Right: Controls */}
            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={handleToggleNavbar}
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider shadow-lg cursor-pointer transition-colors ${
                  showNavbar && !isFullscreen
                    ? "bg-[#C44341] border-[#C44341] text-white"
                    : "bg-black/85 border-white/25 hover:border-white text-gray-200"
                }`}
              >
                {showNavbar && !isFullscreen ? "Sembunyikan Menu" : "Tampilkan Menu"}
              </button>

              <button
                type="button"
                onClick={handleCycleMapStyle}
                title="Ganti Gaya Peta (GTA Atlas / Satelit / Siang)"
                className="px-2.5 py-2 rounded-[2px] bg-black/85 border border-white/25 hover:border-[#F5C518] text-white text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer"
              >
                {mapStyleLabel}
              </button>

              <button
                type="button"
                onClick={handleToggleTerritories}
                title="Tampilkan / Sembunyikan Wilayah Geng"
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer transition-colors ${
                  showTerritories
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-black/85 border-white/25 hover:border-white text-gray-300"
                }`}
              >
                Wilayah
              </button>

              <button
                type="button"
                onClick={handleToggleSound}
                title={isSoundEnabled ? "Matikan Efek Suara GTA" : "Nyalakan Efek Suara GTA"}
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer transition-colors ${
                  isSoundEnabled
                    ? "bg-black/85 border-[#F5C518]/60 text-[#F5C518]"
                    : "bg-black/85 border-white/25 text-gray-400"
                }`}
              >
                {isSoundEnabled ? "Suara On" : "Mute"}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isSoundEnabled) playGtaMenuTick();
                  setIsRadioMenuOpen((prev) => !prev);
                }}
                title="Kirim Pesan Cepat Radio 1-Tap"
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer transition-colors ${
                  isRadioMenuOpen
                    ? "bg-[#38BDF8] border-[#38BDF8] text-black"
                    : "bg-black/85 border-white/25 hover:border-[#38BDF8] text-white"
                }`}
              >
                Radio
              </button>

              {myPosition && (
                <button
                  type="button"
                  onClick={handleToggleFollow}
                  title="Kunci Kamera Mengikuti Posisi"
                  className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer transition-colors ${
                    isFollowingMe
                      ? "bg-[#F5C518] border-[#F5C518] text-black"
                      : "bg-black/85 border-white/25 hover:border-white text-gray-200"
                  }`}
                >
                  Ikuti
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleWakeLock}
                title="Jaga Layar Tetap Menyala"
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer ${
                  isWakeLockActive
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-black/85 border-white/25 hover:border-white text-gray-300"
                }`}
              >
                Layar
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isFullscreen ? "Keluar Layar Penuh" : "Layar Penuh"}
                className={`px-2.5 py-2 rounded-[2px] border text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer ${
                  isFullscreen
                    ? "bg-white text-black border-white"
                    : "bg-black/85 border-white/25 hover:border-white text-gray-300"
                }`}
              >
                {isFullscreen ? "Normal" : "Penuh"}
              </button>

              <button
                type="button"
                onClick={handleOpenRenameModal}
                title="Ubah Nama"
                className="px-2.5 py-2 rounded-[2px] bg-black/85 border border-white/25 hover:border-white text-gray-200 text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer"
              >
                Ubah Nama
              </button>

              <button
                type="button"
                onClick={handleLeaveGowes}
                className="px-3 py-2 rounded-[2px] bg-[#C44341] hover:bg-[#A93434] border border-[#C44341] text-white text-[11px] sm:text-xs font-mono font-bold uppercase shadow-lg cursor-pointer transition-colors"
              >
                Selesai
              </button>
            </div>
          </div>

          {/* GTA V Pause Map Blip Legend Drawer */}
          {isRiderListOpen && (
            <div className="absolute top-16 left-3 z-20 w-[calc(100vw-1.5rem)] sm:w-80 max-h-[55vh] overflow-y-auto rounded-[2px] bg-black/90 border border-white/25 p-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between border-b border-white/15 pb-2">
                <span
                  className="text-xs font-black uppercase tracking-wider text-white"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Map Legend • Blips ({activeRiders.length})
                </span>
                <span className="text-[10px] font-mono text-gray-400">
                  Tap rider untuk waypoint
                </span>
              </div>

              {myPosition && (
                <div className="p-2.5 rounded-[2px] bg-white/10 border border-white/25 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-3 h-3 bg-white border border-black rotate-45 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white uppercase truncate">
                        {nameInput.trim()} (Kamu)
                      </p>
                      <p className="text-[10px] font-mono text-gray-300">
                        GPS Aktif
                        {typeof myPosition.speed === "number" && myPosition.speed > 0.5
                          ? ` • ${(myPosition.speed * 3.6).toFixed(0)} km/j`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleOpenRenameModal}
                      className="text-[10px] font-mono text-[#F5C518] hover:underline cursor-pointer uppercase"
                    >
                      Ubah Nama
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusCommand({
                          lat: myPosition.lat,
                          lng: myPosition.lng,
                          zoom: 16,
                          nonce: Date.now(),
                        });
                        setIsRiderListOpen(false);
                      }}
                      className="text-[10px] font-mono text-white hover:underline cursor-pointer uppercase"
                    >
                      Fokus
                    </button>
                  </div>
                </div>
              )}

              {sortedOtherRiders.length === 0 ? (
                <p className="text-xs font-mono text-gray-500 py-3 text-center">
                  Belum ada rider lain yang bergabung.
                </p>
              ) : (
                sortedOtherRiders.map((rider) => {
                  const dist = myPosition
                    ? calculateDistanceMeters(
                        myPosition.lat,
                        myPosition.lng,
                        rider.lat,
                        rider.lng
                      )
                    : null;
                  const isSelected =
                    navTarget?.type === "rider" && navTarget.riderId === rider.id;

                  return (
                    <button
                      key={rider.id}
                      type="button"
                      onClick={() => handleSelectRider(rider)}
                      className={`w-full text-left p-2.5 rounded-[2px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? "bg-[#B44CFF]/20 border-[#B44CFF]"
                          : "bg-white/5 border-white/10 hover:border-white/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border-2 border-black"
                          style={{
                            backgroundColor: "#FFFFFF",
                            boxShadow: `0 0 0 2px ${
                              isSelected ? "#B44CFF" : rider.color
                            }`,
                          }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white uppercase truncate">
                            {rider.name}
                          </p>
                          <p className="text-[10px] font-mono text-gray-400">
                            {typeof rider.speed === "number" && rider.speed > 0.5
                              ? `${(rider.speed * 3.6).toFixed(0)} km/j • `
                              : ""}
                            {formatRelativeTime(rider.updatedAt, nowMs)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-bold text-white block">
                          {dist !== null ? formatDistance(dist) : "-"}
                        </span>
                        <span
                          className={`text-[9px] font-mono uppercase ${
                            isSelected ? "text-[#B44CFF] font-bold" : "text-gray-400"
                          }`}
                        >
                          {isSelected ? "Waypoint" : "Arahkan"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}

              {/* Legenda Wilayah Geng (GTA San Andreas Style) */}
              <div className="pt-2 mt-2 border-t border-white/15 space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400 font-bold block">
                  Wilayah Geng (San Andreas)
                </span>
                <div className="grid grid-cols-1 gap-1">
                  {GANG_TERRITORIES.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded-[2px] bg-white/5 border border-white/10 text-[10px] font-mono"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 shrink-0 border border-black"
                          style={{ backgroundColor: t.color }}
                        />
                        <span className="text-white font-bold truncate">
                          {t.gangName}
                        </span>
                      </div>
                      <span className="text-gray-300 shrink-0">{t.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* GPS Warning or Toast */}
          {(gpsError || toastText) && (
            <div className="absolute top-16 right-3 z-20 max-w-xs px-3.5 py-2 rounded-[2px] bg-black/90 border border-[#F5C518]/60 text-[#F5C518] text-xs font-mono shadow-xl">
              {gpsError ? gpsError : toastText}
            </div>
          )}

          {/* Quick Radio 1-Tap Menu (GTA Interaction Menu) */}
          {isRadioMenuOpen && (
            <div className="absolute top-16 right-3 z-30 w-56 rounded-[2px] bg-black/92 border border-white/25 border-t-[3px] border-t-[#38BDF8] p-2.5 shadow-2xl space-y-1.5 font-mono">
              <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8]">
                  Quick Radio (1-Tap)
                </span>
                <button
                  type="button"
                  onClick={() => setIsRadioMenuOpen(false)}
                  className="text-gray-400 hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {RADIO_PRESETS.map((preset) => (
                <button
                  key={preset.text}
                  type="button"
                  onClick={() => handleSendRadioPing(preset)}
                  className="w-full text-left px-2.5 py-2 rounded-[2px] bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-white font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <span
                    className="w-2 h-2 shrink-0"
                    style={{ backgroundColor: preset.color }}
                  />
                  <span>{preset.text}</span>
                </button>
              ))}
            </div>
          )}

          {/* GTA Online Style Join / Radio Feed */}
          {gtaFeed.length > 0 && (
            <div className="absolute top-28 sm:top-auto sm:bottom-20 left-3 z-20 pointer-events-none flex flex-col gap-1.5 max-w-[260px] sm:max-w-xs">
              {gtaFeed.map((item) => (
                <div
                  key={item.id}
                  className="px-2.5 py-1.5 rounded-[2px] bg-black/85 border border-white/15 border-l-[3px] text-[11px] font-mono text-white shadow-lg animate-in fade-in duration-200"
                  style={{ borderLeftColor: item.accentColor }}
                >
                  {item.text}
                </div>
              ))}
            </div>
          )}

          {/* Bottom-Left GTA V Speed & GPS Mini-HUD */}
          {myPosition && (
            <div className="hidden sm:flex absolute bottom-4 left-3 z-20 pointer-events-none bg-black/85 border border-white/20 border-b-2 border-b-[#F5C518] rounded-[2px] px-3.5 py-2 items-center gap-4 shadow-xl font-mono">
              <div>
                <span className="text-[9px] uppercase tracking-wider text-gray-400 block">
                  Kecepatan
                </span>
                <span
                  className="text-lg font-black text-white leading-none"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {typeof myPosition.speed === "number" && myPosition.speed > 0.4
                    ? Math.round(myPosition.speed * 3.6)
                    : 0}{" "}
                  <span className="text-[10px] font-mono text-gray-400">KM/J</span>
                </span>
              </div>
              <div className="w-px h-7 bg-white/15" />
              <div>
                <span className="text-[9px] uppercase tracking-wider text-gray-400 block">
                  Akurasi GPS
                </span>
                <span className="text-xs font-bold text-emerald-400">
                  {typeof myPosition.accuracy === "number"
                    ? `±${Math.round(myPosition.accuracy)}m`
                    : "Aktif"}
                </span>
              </div>
              {currentTerritory && (
                <>
                  <div className="w-px h-7 bg-white/15" />
                  <div>
                    <span className="text-[9px] uppercase tracking-wider text-gray-400 block">
                      Wilayah
                    </span>
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 inline-block border border-black"
                        style={{ backgroundColor: currentTerritory.color }}
                      />
                      <span>
                        {currentTerritory.name} ({currentTerritory.gangName})
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Bottom-Right GTA V Waypoint / Objective Card */}
          {navTarget && (
            <div
              className={`absolute bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:w-96 z-20 p-4 rounded-[2px] bg-black/90 border border-white/20 border-t-[3px] shadow-2xl space-y-3 ${
                navTarget.type === "destination"
                  ? "border-t-[#F5C518]"
                  : "border-t-[#B44CFF]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={`text-[10px] font-mono uppercase font-black tracking-widest block ${
                      navTarget.type === "destination"
                        ? "text-[#F5C518]"
                        : "text-[#B44CFF]"
                    }`}
                  >
                    {navTarget.type === "destination"
                      ? "Objektif Destinasi"
                      : "Waypoint Rider"}
                  </span>
                  <h2
                    className="text-base sm:text-lg font-black uppercase text-white truncate"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {navTarget.type === "destination"
                      ? destination?.name || "Destinasi Gowes"
                      : activeTrackedRider?.name || "Rider"}
                  </h2>
                  {navTarget.type === "destination" && destination?.address && (
                    <p className="text-[11px] text-gray-400 truncate">
                      {destination.address}
                    </p>
                  )}
                  {navTarget.type === "destination" && destination?.notes && (
                    <p className="text-[11px] text-[#EAE6DD]/90 mt-0.5 line-clamp-2">
                      {destination.notes}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isSoundEnabled) playGtaClearSound();
                    setNavTarget(null);
                    setNavRoute(null);
                  }}
                  className="px-2.5 py-1 rounded-[2px] bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-mono uppercase cursor-pointer shrink-0"
                >
                  Tutup
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-xs font-mono">
                {isRouting && !navRoute ? (
                  <span className="text-gray-400 flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border-2 border-[#F5C518] border-t-transparent rounded-full animate-spin" />
                    Menghitung rute GPS...
                  </span>
                ) : navRoute ? (
                  <div className="flex items-center gap-3">
                    <span className="text-white font-bold">
                      {formatDistance(navRoute.distanceMeters)}
                    </span>
                    <span className="text-[#F5C518] font-bold">
                      ±{navRoute.durationMinutes} mnt gowes
                    </span>
                    {navRoute.isFallback && (
                      <span className="text-[10px] text-gray-400">(Garis lurus)</span>
                    )}
                  </div>
                ) : (
                  <span className="text-gray-400">Menunggu rute...</span>
                )}

                {navTargetCoords && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${navTargetCoords.lat},${navTargetCoords.lng}&travelmode=bicycling`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-[2px] bg-[#C44341] hover:bg-[#A93434] text-white text-[11px] font-bold uppercase shrink-0"
                  >
                    Google Maps
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Modal Ubah Nama */}
          {isRenameModalOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
              <form
                onSubmit={handleSaveRename}
                className="w-full max-w-sm rounded-[2px] bg-[#0B0D13] border border-white/25 border-t-[3px] border-t-[#C44341] p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3
                    className="text-base font-black uppercase text-white"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    Ubah Nama Rider
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsRenameModalOpen(false)}
                    className="text-gray-400 hover:text-white text-sm font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="rename-rider-input"
                    className="text-xs font-mono text-gray-300 uppercase block"
                  >
                    Nama Baru *
                  </label>
                  <input
                    id="rename-rider-input"
                    type="text"
                    required
                    autoFocus
                    maxLength={32}
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    placeholder="Masukkan nama baru..."
                    className="w-full px-3.5 py-2.5 rounded-[2px] bg-black/80 border border-white/20 focus:border-[#F5C518] text-white text-sm outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRenameModalOpen(false)}
                    disabled={isSavingRename}
                    className="px-4 py-2 rounded-[2px] bg-white/10 hover:bg-white/20 text-gray-300 text-xs font-mono uppercase cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingRename || !renameDraft.trim()}
                    className="px-4 py-2 rounded-[2px] bg-[#C44341] hover:bg-[#A93434] disabled:opacity-50 text-white text-xs font-mono font-bold uppercase cursor-pointer"
                  >
                    {isSavingRename ? "Menyimpan..." : "Simpan Nama"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
