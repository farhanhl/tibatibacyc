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
import { calculateDistanceMeters, escapeHtml } from "@/lib/liveGowesService";
import { GANG_TERRITORIES, findTerritoryAtPoint } from "@/lib/gangTerritories";

export type LiveMapStyle = "gtav" | "satellite" | "light";

interface LiveGowesMapProps {
  myPosition: {
    lat: number;
    lng: number;
    accuracy?: number | null;
    heading?: number | null;
    speed?: number | null;
  } | null;
  myName: string;
  myRiderId: string;
  riders: LiveRider[];
  destination: LiveGowesDestination | null;
  navTarget: NavigationTarget;
  navRoute: NavigationRouteInfo | null;
  mapStyle: LiveMapStyle;
  showTerritories?: boolean;
  isFullscreen?: boolean;
  showNavbar?: boolean;
  isFollowingMe?: boolean;
  focusCommand: { lat: number; lng: number; zoom?: number; nonce: number } | null;
  fitRouteNonce: number;
  onSelectRider: (rider: LiveRider) => void;
  onSelectDestination: () => void;
  onUserDragMap?: () => void;
}

function calculateBearing(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export default function LiveGowesMap({
  myPosition,
  myName,
  myRiderId,
  riders,
  destination,
  navTarget,
  navRoute,
  mapStyle,
  showTerritories = true,
  isFullscreen,
  showNavbar,
  isFollowingMe,
  focusCommand,
  fitRouteNonce,
  onSelectRider,
  onSelectDestination,
  onUserDragMap,
}: LiveGowesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayersRef = useRef<L.TileLayer[]>([]);
  const [mapReady, setMapReady] = useState(false);

  const myMarkerRef = useRef<L.Marker | null>(null);
  const myAccuracyCircleRef = useRef<L.Circle | null>(null);
  const otherMarkersRef = useRef<Map<string, L.Marker>>(new Map());
  const destMarkerRef = useRef<L.Marker | null>(null);
  const navCasingPolylineRef = useRef<L.Polyline | null>(null);
  const navPolylineRef = useRef<L.Polyline | null>(null);
  const territoryLayerGroupRef = useRef<L.LayerGroup | null>(null);

  const prevMyPosRef = useRef<{ lat: number; lng: number } | null>(null);
  const headingRef = useRef<number>(0);

  const onSelectRiderRef = useRef(onSelectRider);
  const onSelectDestinationRef = useRef(onSelectDestination);
  const onUserDragMapRef = useRef(onUserDragMap);
  const ridersMapRef = useRef<Map<string, LiveRider>>(new Map());

  useEffect(() => {
    onSelectRiderRef.current = onSelectRider;
  }, [onSelectRider]);

  useEffect(() => {
    onSelectDestinationRef.current = onSelectDestination;
  }, [onSelectDestination]);

  useEffect(() => {
    onUserDragMapRef.current = onUserDragMap;
  }, [onUserDragMap]);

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
      .addAttribution("© OpenStreetMap • Google")
      .addTo(map);

    map.on("dragstart", () => {
      onUserDragMapRef.current?.();
    });

    mapInstanceRef.current = map;
    territoryLayerGroupRef.current = L.layerGroup().addTo(map);
    setMapReady(true);

    const invalidateTimer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(invalidateTimer);
      setMapReady(false);
      otherMarkersRef.current.clear();
      tileLayersRef.current = [];
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      myMarkerRef.current = null;
      myAccuracyCircleRef.current = null;
      destMarkerRef.current = null;
      navCasingPolylineRef.current = null;
      navPolylineRef.current = null;
      territoryLayerGroupRef.current = null;
    };
  }, []);

  // Render GTA San Andreas Gang Territory Zones (non-clickable, hover-only tooltip)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = territoryLayerGroupRef.current;
    if (!map || !group || !mapReady) return;

    group.clearLayers();
    if (!showTerritories) return;

    GANG_TERRITORIES.forEach((territory) => {
      const poly = L.polygon(territory.polygon, {
        color: territory.color,
        weight: 2,
        opacity: 0.78,
        dashArray: "6, 6",
        smoothFactor: 1.5,
        lineJoin: "round",
        fillColor: territory.color,
        fillOpacity: 0.16,
        interactive: false,
      });

      poly.addTo(group);
      poly.bringToBack();
    });

    const hoverTooltip = L.tooltip({
      direction: "top",
      offset: [0, -10],
      opacity: 0.95,
      interactive: false,
    });

    const handleMouseMove = (e: L.LeafletMouseEvent) => {
      const origEvent = e.originalEvent as PointerEvent | MouseEvent | undefined;
      if (origEvent && "pointerType" in origEvent && origEvent.pointerType === "touch") {
        return;
      }
      const matched = findTerritoryAtPoint(e.latlng.lat, e.latlng.lng);
      if (matched) {
        hoverTooltip
          .setLatLng(e.latlng)
          .setContent(
            `<div style="font-family:monospace;font-size:11px;font-weight:700;color:#fff;background:#090b10;padding:3px 6px;border-left:3px solid ${matched.color};">
              ${escapeHtml(matched.gangName)} • ${escapeHtml(matched.name)}
            </div>`
          );
        if (!map.hasLayer(hoverTooltip)) {
          hoverTooltip.addTo(map);
        }
      } else if (map.hasLayer(hoverTooltip)) {
        map.removeLayer(hoverTooltip);
      }
    };

    const handleMouseOut = () => {
      if (map.hasLayer(hoverTooltip)) {
        map.removeLayer(hoverTooltip);
      }
    };

    map.on("mousemove", handleMouseMove);
    map.on("mouseout", handleMouseOut);

    return () => {
      map.off("mousemove", handleMouseMove);
      map.off("mouseout", handleMouseOut);
      if (map.hasLayer(hoverTooltip)) {
        map.removeLayer(hoverTooltip);
      }
    };
  }, [showTerritories, mapReady]);

  // Swap tile layers cleanly when mapStyle changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    tileLayersRef.current.forEach((layer) => {
      map.removeLayer(layer);
    });
    tileLayersRef.current = [];

    if (mapStyle === "gtav") {
      const gtavBase = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          subdomains: ["a", "b", "c"],
          className: "map-tiles-gtav",
        }
      ).addTo(map);
      gtavBase.bringToBack();
      tileLayersRef.current = [gtavBase];
    } else if (mapStyle === "satellite") {
      const satHybrid = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
        {
          maxZoom: 20,
          subdomains: ["0", "1", "2", "3"],
          className: "map-tiles-gtav-sat",
        }
      ).addTo(map);
      satHybrid.bringToBack();
      tileLayersRef.current = [satHybrid];
    } else {
      const lightBase = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          subdomains: ["a", "b", "c"],
        }
      ).addTo(map);
      lightBase.bringToBack();
      tileLayersRef.current = [lightBase];
    }
  }, [mapStyle, mapReady]);

  // Update my own GTA V Player Arrow Blip and accuracy circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !myPosition) return;

    if (
      typeof myPosition.heading === "number" &&
      Number.isFinite(myPosition.heading) &&
      (myPosition.speed ?? 0) > 0.4
    ) {
      headingRef.current = myPosition.heading;
    } else if (prevMyPosRef.current) {
      const moved = calculateDistanceMeters(
        prevMyPosRef.current.lat,
        prevMyPosRef.current.lng,
        myPosition.lat,
        myPosition.lng
      );
      if (moved >= 3) {
        headingRef.current = calculateBearing(
          prevMyPosRef.current.lat,
          prevMyPosRef.current.lng,
          myPosition.lat,
          myPosition.lng
        );
      }
    }
    prevMyPosRef.current = { lat: myPosition.lat, lng: myPosition.lng };

    const headingDeg = Math.round(headingRef.current);
    const safeName = escapeHtml((myName || "KAMU").toUpperCase());

    const myIcon = L.divIcon({
      className: "gtav-my-blip",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;pointer-events:none;">
          <div style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;transform:rotate(${headingDeg}deg);transition:transform 0.35s ease-out;">
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M22 20 L8 4 L36 4 Z" fill="#FFFFFF" fill-opacity="0.18"/>
              <polygon points="22,8 31,32 22,26 13,32" fill="#FFFFFF" stroke="#000000" stroke-width="2.4" stroke-linejoin="round"/>
            </svg>
          </div>
          <div style="background:rgba(0,0,0,0.88);color:#FFFFFF;border:1px solid rgba(255,255,255,0.4);padding:1px 6px;border-radius:2px;font-size:9px;font-weight:800;font-family:monospace;letter-spacing:0.6px;white-space:nowrap;margin-top:-4px;box-shadow:0 2px 6px rgba(0,0,0,0.8);">
            ${safeName}
          </div>
        </div>
      `,
      iconSize: [140, 60],
      iconAnchor: [70, 22],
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
        ? Math.min(Math.max(myPosition.accuracy, 10), 120)
        : 20;

    if (myAccuracyCircleRef.current) {
      myAccuracyCircleRef.current.setLatLng([myPosition.lat, myPosition.lng]);
      myAccuracyCircleRef.current.setRadius(radius);
    } else {
      myAccuracyCircleRef.current = L.circle([myPosition.lat, myPosition.lng], {
        radius,
        color: "#EAE6DD",
        weight: 1,
        opacity: 0.35,
        fillColor: "#EAE6DD",
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map);
    }
  }, [myPosition, myName, mapReady]);

  // Follow camera when isFollowingMe is active
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady || !isFollowingMe || !myPosition) return;
    map.panTo([myPosition.lat, myPosition.lng], {
      animate: true,
      duration: 0.45,
    });
  }, [isFollowingMe, myPosition, mapReady]);

  // Diff and update other active riders' GTA Online Blips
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
      const safeName = escapeHtml(rider.name.toUpperCase());
      const crewColor = rider.color || "#38BDF8";
      const ringColor = isSelected ? "#B44CFF" : crewColor;
      const dotSize = isSelected ? 18 : 15;

      const riderIcon = L.divIcon({
        className: "gtav-rider-blip",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
            isSelected ? "scale(1.1)" : "scale(1)"
          };transition:transform 0.15s ease;">
            <div style="background:rgba(0,0,0,0.88);color:#FFFFFF;border:1px solid ${
              isSelected ? "#B44CFF" : "rgba(255,255,255,0.28)"
            };border-left:3px solid ${ringColor};padding:1px 6px;border-radius:2px;font-size:9px;font-weight:800;font-family:monospace;letter-spacing:0.5px;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.85);">
              ${safeName}
            </div>
            <div style="width:${dotSize}px;height:${dotSize}px;border-radius:50%;background:#FFFFFF;border:2.5px solid #000000;box-shadow:0 0 0 2px ${ringColor}, 0 2px 6px rgba(0,0,0,0.9);"></div>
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

  // Update active destination GTA V Mission Objective Blip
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
    const rawName = destination.name || "Destinasi Gowes";
    const shortName =
      rawName.length > 22 ? rawName.slice(0, 20) + "..." : rawName;
    const safeName = escapeHtml(shortName.toUpperCase());

    const destIcon = L.divIcon({
      className: "gtav-dest-blip",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:${
          isSelected ? "scale(1.08)" : "scale(1)"
        };transition:transform 0.15s ease;">
          <div style="background:rgba(0,0,0,0.92);color:#F5C518;border:1.5px solid #F5C518;padding:2px 7px;border-radius:2px;font-size:9px;font-weight:900;font-family:monospace;letter-spacing:0.6px;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 8px rgba(0,0,0,0.9);">
            DESTINASI • ${safeName}
          </div>
          <div style="width:24px;height:24px;border-radius:50%;background:#F5C518;border:2.5px solid #000000;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.9);">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="2" y="2" width="2" height="12" fill="#000000"/>
              <rect x="4" y="2" width="3" height="3" fill="#000000"/>
              <rect x="7" y="5" width="3" height="3" fill="#000000"/>
              <rect x="10" y="2" width="3" height="3" fill="#000000"/>
              <rect x="4" y="8" width="3" height="3" fill="#000000"/>
              <rect x="10" y="8" width="3" height="3" fill="#000000"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [200, 48],
      iconAnchor: [100, 36],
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

  // Update GTA V Black-Cased GPS Route Polylines
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !mapReady) return;

    if (navCasingPolylineRef.current) {
      map.removeLayer(navCasingPolylineRef.current);
      navCasingPolylineRef.current = null;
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
      navTarget.type === "destination" ? "#F5C518" : "#B44CFF";

    // Outer solid black casing
    navCasingPolylineRef.current = L.polyline(latLngs, {
      color: "#000000",
      weight: 9,
      opacity: navRoute.isFallback ? 0.55 : 0.92,
      dashArray: navRoute.isFallback ? "9, 9" : undefined,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(map);

    // Inner bright GTA GPS line (Yellow Mission / Purple Waypoint)
    navPolylineRef.current = L.polyline(latLngs, {
      color: routeColor,
      weight: 5,
      opacity: 0.98,
      dashArray: navRoute.isFallback ? "9, 9" : undefined,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(map);
  }, [navRoute, navTarget, mapReady]);

  // Fit bounds once when user triggers a new route
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (
      !map ||
      !mapReady ||
      fitRouteNonce === 0 ||
      !navRoute ||
      navRoute.points.length < 2
    ) {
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
    <div className="relative w-full h-full isolate gtav-map-shell">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* GTA V North Compass Indicator */}
      <div className="hidden sm:flex absolute top-3 left-1/2 -translate-x-1/2 z-[450] pointer-events-none items-center justify-center w-6 h-6 bg-black/85 border border-white/30 rounded-[2px] text-[10px] font-mono font-black text-white shadow-md">
        N
      </div>
    </div>
  );
}
