import { NextRequest, NextResponse } from "next/server";
import { getJakartaDateInfo } from "@/lib/visitorCount";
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

const CATEGORY_LABELS: Record<string, string> = {
  saran: "💡 Saran",
  kritik: "📝 Kritik",
  ide_rute: "🗺️ Ide Rute Gowes",
  lainnya: "💬 Lainnya",
};

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown> = {};
    try {
      const text = await req.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      body = {};
    }

    const kategori = typeof body.kategori === "string" ? body.kategori.trim() : "saran";
    const pesan = typeof body.pesan === "string" ? body.pesan.trim() : "";

    if (!pesan) {
      return NextResponse.json(
        { success: false, error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { formattedDate } = getJakartaDateInfo();
    const categoryLabel = CATEGORY_LABELS[kategori] || CATEGORY_LABELS.lainnya;

    const messageText =
      `💬 <b>Kritik & Saran Baru Masuk!</b>\n\n` +
      `🏷️ <b>Kategori:</b> ${escapeHtml(categoryLabel)}\n` +
      `📝 <b>Pesan:</b>\n${escapeHtml(pesan)}\n\n` +
      `📅 <b>Tanggal:</b> ${formattedDate}`;

    const telegramResult = await sendTelegramNotification({
      text: messageText,
      parseMode: "HTML",
    });

    return NextResponse.json({
      success: true,
      delivered: telegramResult.delivered,
    });
  } catch (error: unknown) {
    console.error("Feedback Notification API Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
