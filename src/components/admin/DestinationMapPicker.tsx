"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { escapeHtml } from "@/lib/liveGowesService";

interface DestinationMapPickerProps {
  lat: number;
  lng: number;
  label?: string;
  onPick: (lat: number, lng: number) => void;
}

const DEFAULT_CENTER: [number, number] = [-6.2648671, 107.0169006];

export default function DestinationMapPicker({
  lat,
  lng,
  label,
  onPick,
}: DestinationMapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const buildPinIcon = (text?: string) => {
    const safeLabel = escapeHtml(text || "Destinasi Gowes");
    return L.divIcon({
      className: "admin-dest-picker-pin",
      html: `
        <div style="display:flex;flex-direction:column;align-items:center;cursor:grab;">
          <div style="background:#C44341;color:#ffffff;border:1.5px solid #ffffff;padding:2px 8px;border-radius:10px;font-size:10px;font-weight:800;font-family:monospace;white-space:nowrap;box-shadow:0 2px 10px rgba(0,0,0,0.85);margin-bottom:3px;">
            🏁 ${safeLabel}
          </div>
          <div style="width:16px;height:16px;border-radius:50%;background:#C44341;border:2.5px solid #FBBF24;box-shadow:0 0 10px #C44341;"></div>
        </div>
      `,
      iconSize: [180, 44],
      iconAnchor: [90, 36],
    });
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasValid =
      typeof lat === "number" &&
      typeof lng === "number" &&
      (lat !== 0 || lng !== 0);
    const initialCenter: [number, number] = hasValid ? [lat, lng] : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: hasValid ? 15 : 13,
      minZoom: 9,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      subdomains: ["a", "b", "c"],
      className: "map-tiles-dark",
    }).addTo(map);

    if (hasValid) {
      const m = L.marker(initialCenter, {
        icon: buildPinIcon(label),
        draggable: true,
      }).addTo(map);

      m.on("dragend", () => {
        const pos = m.getLatLng();
        onPickRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      markerRef.current = m;
    }

    map.on("click", (e: L.LeafletMouseEvent) => {
      const pickedLat = Number(e.latlng.lat.toFixed(6));
      const pickedLng = Number(e.latlng.lng.toFixed(6));
      onPickRef.current(pickedLat, pickedLng);
    });

    mapRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external lat/lng/label changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const hasValid =
      typeof lat === "number" &&
      typeof lng === "number" &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      (lat !== 0 || lng !== 0);

    if (!hasValid) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      markerRef.current.setIcon(buildPinIcon(label));
    } else {
      const m = L.marker([lat, lng], {
        icon: buildPinIcon(label),
        draggable: true,
      }).addTo(map);
      m.on("dragend", () => {
        const pos = m.getLatLng();
        onPickRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      markerRef.current = m;
    }

    const currentCenter = map.getCenter();
    const dist =
      Math.abs(currentCenter.lat - lat) + Math.abs(currentCenter.lng - lng);
    if (dist > 0.0005) {
      map.panTo([lat, lng], { animate: true });
    }
  }, [lat, lng, label]);

  return (
    <div className="relative w-full h-[300px] sm:h-[340px] rounded-xl overflow-hidden border border-white/15 isolate">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute top-2.5 left-2.5 z-[500] pointer-events-none px-2.5 py-1 rounded-lg bg-black/80 border border-white/15 text-[10px] font-mono text-gray-300">
        Klik peta atau geser pin merah untuk menentukan titik destinasi
      </div>
    </div>
  );
}
