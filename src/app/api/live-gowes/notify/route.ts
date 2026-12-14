import { NextRequest, NextResponse } from "next/server";
import { sendTelegramNotification } from "@/lib/telegram";

export const dynamic = "force-dynamic";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const name =
      typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const accuracy =
      typeof body.accuracy === "number" && Number.isFinite(body.accuracy)
        ? body.accuracy
        : null;

    if (
      !name ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { success: false, error: "Nama dan koordinat lokasi tidak valid." },
        { status: 400 }
      );
    }

    // Best-effort reverse geocode untuk mendapatkan nama jalan/area yang mudah dibaca
    let readableLocation = "";
    try {
      const geoRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`,
        {
          headers: { "User-Agent": "tibatibacyc-live-gowes/1.0" },
          cache: "no-store",
          signal: AbortSignal.timeout(2500),
        }
      );
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        const addr = geoData?.address || {};
        const parts = [
          addr.road || addr.pedestrian || addr.residential,
          addr.suburb || addr.village || addr.neighbourhood || addr.city_district,
          addr.city || addr.town || addr.county || addr.state_district,
        ].filter(Boolean);

        if (parts.length > 0) {
          readableLocation = parts.join(", ");
        } else if (typeof geoData?.display_name === "string") {
          readableLocation = geoData.display_name
            .split(",")
            .slice(0, 3)
            .join(",")
            .trim();
        }
      }
    } catch {
      // Abaikan jika reverse geocode timeout/gagal
    }

    const waktuWib = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());

    const accuracyText =
      accuracy && accuracy > 0 ? ` (±${Math.round(accuracy)}m)` : "";

    const lines = [
      `🚴 <b>Rider Baru Ikut Live Gowes!</b>`,
      ``,
      `👤 <b>Nama:</b> ${escapeHtml(name)}`,
    ];

    if (readableLocation) {
      lines.push(`📍 <b>Lokasi:</b> ${escapeHtml(readableLocation)}`);
    }

    lines.push(
      `🧭 <b>Koordinat:</b> <code>${lat.toFixed(6)}, ${lng.toFixed(6)}</code>${accuracyText}`,
      `🗺️ <a href="https://www.google.com/maps?q=${lat},${lng}">Lihat Posisi di Google Maps ↗</a>`,
      `🔴 <a href="https://www.tibatibacyc.my.id/live-gowes">Buka Peta Live Gowes ↗</a>`,
      `🕐 <b>Waktu:</b> ${waktuWib} WIB`
    );

    const result = await sendTelegramNotification({
      text: lines.join("\n"),
      parseMode: "HTML",
    });

    return NextResponse.json({
      success: true,
      delivered: result.delivered,
    });
  } catch (err) {
    console.error("Error in /api/live-gowes/notify:", err);
    return NextResponse.json(
      { success: false, error: "Gagal mengirim notifikasi Telegram." },
      { status: 500 }
    );
  }
}
