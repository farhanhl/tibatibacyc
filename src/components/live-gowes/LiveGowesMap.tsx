"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  LiveRider,
  LiveGowesDestination,
  NavigationTarget,
  NavigationRouteInfo,
} from "@/types/liveGowes";
import { escapeHtml } from "@/lib/liveGowesService";

interface LiveGowesMapProps {
  myPosition: { lat: number; lng: number; accuracy?: number | null } | null;
  myName: string;
  myRiderId: string;
  riders: LiveRider[];
  destination: LiveGowesDestination | null;
  navTarget: NavigationTarget;
  navRoute: NavigationRouteInfo | null;
  isDarkMap: boolean;
  isFullscreen?: boolean;
  showNavbar?: boolean;
  focusCommand: { lat: number; lng: number; zoom?: number; nonce: number } | null;
  fitRouteNonce: number;
  onSelectRider: (rider: LiveRider) => void;
  onSelectDestination: () => void;
}

export default function LiveGowesMap({
  myPosition,
  myName,
  myRiderId,
  riders,
  destination,
  navTarget,
  navRoute,
  isDarkMap,
  isFullscreen,
  showNavbar,
  focusCommand,
  fitRouteNonce,
  onSelectRider,
  onSelectDestination,
}: LiveGowesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const myMarkerRef = useRef<L.Marker | null>(null);
  const myAccuracyCircleRef = useRef<L.Circle | null>(null);
  const otherMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const destMarkerRef = useRef<L.Marker | null>(null);
  const navGlowPolylineRef = useRef<L.Polyline | null>(null);
  const navPolylineRef = useRef<L.Polyline | null>(null);

  const onSelectRiderRef = useRef(onSelectRider);
  const onSelectDestinationRef = useRef(onSelectDestination);
  const ridersMapRef = useRef<Map<string, LiveRider>>(new Map());

  useEffect(() => {
    onSelectRiderRef.current = onSelectRider;
  }, [onSelectRider]);

  useEffect(() => {
    onSelectDestinationRef.current = onSelectDestination;
  }, [onSelectDestination]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-6.2648671, 107.0169006],
      zoom: 14,
      minZoom: 8,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control
      .attribution({ position: "bottomleft", prefix: false })
      .addAttribution("© OpenStreetMap")
      .addTo(map);

    const tiles = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        subdomains: ["a", "b", "c"],
        className: isDarkMap ? "map-tiles-dark" : "",
      }
    ).addTo(map);

    tileLayerRef.current = tiles;
    mapInstanceRef.current = map;
    setMapReady(true);

    const invalidateTimer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(invalidateTimer);
      setMapReady(false);
      otherMarkersRef.current.clear();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      tileLayerRef.current = null;
      myMarkerRef.current = null;
      myAccuracyCircleRef.current = null;
      destMarkerRef.current = null;
      navGlowPolylineRef.current = null;
      navPolylineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap tile layer class when theme changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const newTiles = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        subdomains: ["a", "b", "c"],
        className: isDarkMap ? "map-tiles-dark" : "",
      }
    ).addTo(map);
    newTiles.bringToBack();
    tileLayerRef.current = newTiles;
  }, [isDarkMap, mapReady]);

  // Update my own GPS marker and accuracy circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !myPosition) return;

    const safeName = escapeHtml(myName || "Saya");
    const myIcon = L.divIcon({
      className: "live-my-pin",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
          <div style="background:rgba(16,185,129,0.95);color:#ffffff;border:1.5px solid #ffffff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:800;font-family:monospace;white-space:nowrap;box-shadow:0 2px 10px rgba(16,185,129,0.75);margin-bottom:3px;">
            Saya (${safeName})
          </div>
          <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:-4px;border-radius:50%;background:rgba(16,185,129,0.35);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
            <span style="width:14px;height:14px;border-radius:50%;background:#10B981;border:2.5px solid #ffffff;box-shadow:0 0 10px #10B981;"></span>
          </div>
        </div>
      `,
      iconSize: [140, 44],
      iconAnchor: [70, 35],
    });

    if (myMarkerRef.current) {
      myMarkerRef.current.setLatLng([myPosition.lat, myPosition.lng]);
      myMarkerRef.current.setIcon(myIcon);
    } else {
      myMarkerRef.current = L.marker([myPosition.lat, myPosition.lng], {
        icon: myIcon,
        zIndexOffset: 900,
        interactive: false,
      }).addTo(map);
    }

    const radius =
      typeof myPosition.accuracy === "number" && Number.isFinite(myPosition.accuracy)
        ? Math.min(Math.max(myPosition.accuracy, 10), 150)
        : 25;

    if (myAccuracyCircleRef.current) {
      myAccuracyCircleRef.current.setLatLng([myPosition.lat, myPosition.lng]);
      myAccuracyCircleRef.current.setRadius(radius);
    } else {
      myAccuracyCircleRef.current = L.circle([myPosition.lat, myPosition.lng], {
        radius,
        color: "#10B981",
        weight: 1,
        opacity: 0.45,
        fillColor: "#10B981",
        fillOpacity: 0.12,
        interactive: false,
      }).addTo(map);
    }
  }, [myPosition, myName, mapReady]);

  // Diff and update other active riders' markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    const others = riders.filter((r) => r.id !== myRiderId);
    const activeIds = new Set(others.map((r) => r.id));

    const nextLookup = new Map<string, LiveRider>();
    others.forEach((r) => nextLookup.set(r.id, r));
    ridersMapRef.current = nextLookup;

    // Remove departed riders
    otherMarkersRef.current.forEach((marker, id) => {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        otherMarkersRef.current.delete(id);
      }
    });

    // Add or update existing riders
    others.forEach((rider) => {
      const isSelected =
        navTarget?.type === "rider" && navTarget.riderId === rider.id;
      const safeName = escapeHtml(rider.name);
      const color = rider.color || "#38BDF8";

      const riderIcon = L.divIcon({
        className: "live-rider-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
            isSelected ? "scale(1.12)" : "scale(1)"
          };transition:transform 0.15s ease;">
            <div style="background:${
              isSelected ? "#0F172A" : "rgba(15,23,42,0.92)"
            };color:#ffffff;border:${
          isSelected ? "2px solid #38BDF8" : `1.5px solid ${color}`
        };padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:700;font-family:monospace;white-space:nowrap;box-shadow:${
          isSelected
            ? "0 0 14px rgba(56,189,248,0.85)"
            : "0 2px 8px rgba(0,0,0,0.75)"
        };margin-bottom:3px;">
              ${isSelected ? "🧭 " : ""}${safeName}
            </div>
            <div style="width:${isSelected ? "16px" : "13px"};height:${
          isSelected ? "16px" : "13px"
        };border-radius:50%;background:${color};border:2.5px solid #ffffff;box-shadow:0 0 10px ${color};"></div>
          </div>
        `,
        iconSize: [140, 42],
        iconAnchor: [70, 34],
      });

      const existing = otherMarkersRef.current.get(rider.id);
      if (existing) {
        existing.setLatLng([rider.lat, rider.lng]);
        existing.setIcon(riderIcon);
        existing.setZIndexOffset(isSelected ? 850 : 600);
      } else {
        const marker = L.marker([rider.lat, rider.lng], {
          icon: riderIcon,
          zIndexOffset: isSelected ? 850 : 600,
        }).addTo(map);

        marker.on("click", () => {
          const latest = ridersMapRef.current.get(rider.id) || rider;
          onSelectRiderRef.current(latest);
        });

        otherMarkersRef.current.set(rider.id, marker);
      }
    });
  }, [riders, myRiderId, navTarget, mapReady]);

  // Update active destination marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    const hasValidDest =
      Boolean(destination?.isActive) &&
      typeof destination?.lat === "number" &&
      typeof destination?.lng === "number" &&
      (destination.lat !== 0 || destination.lng !== 0);

    if (!hasValidDest || !destination) {
      if (destMarkerRef.current) {
        map.removeLayer(destMarkerRef.current);
        destMarkerRef.current = null;
      }
      return;
    }

    const isSelected = navTarget?.type === "destination";
    const safeName = escapeHtml(destination.name || "Destinasi Gowes");

    const destIcon = L.divIcon({
      className: "live-dest-pin",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
          isSelected ? "scale(1.12)" : "scale(1)"
        };transition:transform 0.15s ease;">
          <div style="background:#C44341;color:#ffffff;border:${
            isSelected ? "2px solid #FBBF24" : "1.5px solid #ffffff"
          };padding:3px 9px;border-radius:10px;font-size:10px;font-weight:800;font-family:monospace;white-space:nowrap;box-shadow:0 0 14px rgba(196,67,65,0.9);margin-bottom:3px;">
            🏁 ${safeName}
          </div>
          <div style="width:16px;height:16px;border-radius:50%;background:#C44341;border:2.5px solid #FBBF24;box-shadow:0 0 10px #C44341;"></div>
        </div>
      `,
      iconSize: [180, 46],
      iconAnchor: [90, 38],
    });

    if (destMarkerRef.current) {
      destMarkerRef.current.setLatLng([destination.lat, destination.lng]);
      destMarkerRef.current.setIcon(destIcon);
      destMarkerRef.current.setZIndexOffset(isSelected ? 880 : 750);
    } else {
      const marker = L.marker([destination.lat, destination.lng], {
        icon: destIcon,
        zIndexOffset: isSelected ? 880 : 750,
      }).addTo(map);

      marker.on("click", () => {
        onSelectDestinationRef.current();
      });

      destMarkerRef.current = marker;
    }
  }, [destination, navTarget, mapReady]);

  // Update active navigation route polyline
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    if (navGlowPolylineRef.current) {
      map.removeLayer(navGlowPolylineRef.current);
      navGlowPolylineRef.current = null;
    }
    if (navPolylineRef.current) {
      map.removeLayer(navPolylineRef.current);
      navPolylineRef.current = null;
    }

    if (!navRoute || navRoute.points.length < 2 || !navTarget) return;

    const latLngs = navRoute.points.map(
      (p) => [p.lat, p.lng] as [number, number]
    );
    const routeColor =
      navTarget.type === "destination" ? "#C44341" : "#38BDF8";

    if (!navRoute.isFallback) {
      navGlowPolylineRef.current = L.polyline(latLngs, {
        color: routeColor,
        weight: 9,
        opacity: 0.25,
        lineCap: "round",
        lineJoin: "round",
        interactive: false,
      }).addTo(map);
    }

    navPolylineRef.current = L.polyline(latLngs, {
      color: routeColor,
      weight: 4.5,
      opacity: 0.95,
      dashArray: navRoute.isFallback ? "8, 8" : undefined,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(map);
  }, [navRoute, navTarget, mapReady]);

  // Fit bounds once when user triggers a new route
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || fitRouteNonce === 0 || !navRoute || navRoute.points.length < 2) {
      return;
    }
    const latLngs = navRoute.points.map(
      (p) => [p.lat, p.lng] as [number, number]
    );
    const bounds = L.latLngBounds(latLngs);
    map.invalidateSize();
    map.stop();
    map.fitBounds(bounds, {
      padding: [70, 70],
      maxZoom: 16,
    });
  }, [fitRouteNonce, navRoute, mapReady]);

  // Smooth flyTo when user triggers focus command
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !focusCommand) return;
    map.flyTo([focusCommand.lat, focusCommand.lng], focusCommand.zoom ?? 16, {
      duration: 0.6,
    });
  }, [focusCommand, mapReady]);

  // Invalidate Leaflet map size when fullscreen or navbar toggles
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const t1 = setTimeout(() => map.invalidateSize(), 80);
    const t2 = setTimeout(() => map.invalidateSize(), 300);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isFullscreen, showNavbar]);

  return (
    <div className="relative w-full h-full isolate">
      <div ref={mapContainerRef} className="w-full h-full" />
    </div>
  );
}
