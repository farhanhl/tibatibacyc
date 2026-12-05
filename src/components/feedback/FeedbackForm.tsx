"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FeedbackCategory } from "@/types/feedback";
import { saveFeedback } from "@/lib/feedbackService";

const CATEGORIES: { id: FeedbackCategory; label: string; icon: string }[] = [
  { id: "saran", label: "Saran", icon: "💡" },
  { id: "kritik", label: "Kritik", icon: "📝" },
  { id: "ide_rute", label: "Ide Rute Gowes", icon: "🗺️" },
  { id: "lainnya", label: "Lainnya", icon: "💬" },
];

export default function FeedbackForm() {
  const [kategori, setKategori] = useState<FeedbackCategory>("saran");
  const [pesan, setPesan] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedPesan = pesan.trim();
    if (!trimmedPesan || trimmedPesan.length < 5) {
      setError("Mohon tulis kritik atau saran minimal 5 karakter.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        kategori,
        pesan: trimmedPesan,
      };

      await saveFeedback(payload);

      // Kirim notifikasi ke Telegram (non-blocking)
      fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});

      setIsSuccess(true);
      setPesan("");
      setKategori("saran");
    } catch (err) {
      console.error("Gagal mengirim kritik dan saran:", err);
      setError("Terjadi kesalahan saat menyimpan masukan. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="p-6 sm:p-10 rounded-2xl bg-[#12141A] border border-emerald-500/30 shadow-2xl text-center space-y-6 animate-in fade-in duration-300">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-3xl">
          ✅
        </div>

        <div className="space-y-2 max-w-md mx-auto">
          <h2
            className="text-2xl sm:text-3xl font-black uppercase text-white tracking-tight"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Terima Kasih atas Masukannya!
          </h2>
          <p className="text-sm text-gray-300 leading-relaxed">
            Kritik dan saran kamu sudah kami terima dan akan langsung ditinjau oleh tim pengurus Tiba-Tiba Cycling.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setIsSuccess(false)}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C44341] hover:bg-[#A93434] text-white font-black uppercase text-xs tracking-wider transition-all cursor-pointer"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Kirim Masukan Lainnya
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 hover:text-white font-mono font-bold text-xs transition-colors"
          >
            ← Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl bg-[#12141A] border border-white/20 shadow-2xl overflow-hidden">
      {/* Top Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#C44341] via-[#E15A58] to-black" />

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex items-center gap-2 font-mono">
            <span className="text-base shrink-0">⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Kategori */}
        <div className="space-y-2">
          <label className="block text-xs font-mono font-bold uppercase tracking-wider text-gray-300">
            Kategori Masukan <span className="text-[#C44341]">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setKategori(cat.id)}
                disabled={isSubmitting}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                  kategori === cat.id
                    ? "bg-[#C44341] border-[#C44341] text-white shadow-lg shadow-[#C44341]/30 font-bold"
                    : "bg-black/50 border-white/20 text-gray-300 hover:text-white hover:border-white/40"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Pesan */}
        <div className="space-y-1.5">
          <label
            htmlFor="feedback-pesan"
            className="block text-xs font-mono font-bold uppercase tracking-wider text-gray-300"
          >
            Kritik, Saran, atau Ide Rute <span className="text-[#C44341]">*</span>
          </label>
          <textarea
            id="feedback-pesan"
            rows={5}
            required
            placeholder="Tulis masukan kamu secara jujur dan membangun untuk komunitas Tiba-Tiba Cycling..."
            value={pesan}
            onChange={(e) => setPesan(e.target.value)}
            disabled={isSubmitting}
            className="w-full px-4 py-3 bg-black/50 border border-white/20 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#C44341] focus:ring-1 focus:ring-[#C44341] transition-all text-base sm:text-sm font-sans disabled:opacity-50 resize-y"
          />
          <p className="text-[11px] font-mono text-gray-500">
            Masukan bersifat anonim dan akan langsung masuk ke dashboard admin komunitas.
          </p>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-[#C44341] hover:bg-[#A93434] text-white font-black uppercase text-sm tracking-wider rounded-xl shadow-lg hover:shadow-[#C44341]/50 transition-all transform hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          style={{ fontFamily: "var(--font-display)" }}
        >
          {isSubmitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Mengirim Masukan...</span>
            </>
          ) : (
            <>
              <span>📩</span>
              <span>Kirim Kritik & Saran</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
