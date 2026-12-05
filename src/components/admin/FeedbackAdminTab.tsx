"use client";

import React, { useState } from "react";
import { FeedbackCategory, FeedbackItem, FeedbackStatus } from "@/types/feedback";
import { updateFeedbackStatus, deleteFeedback } from "@/lib/feedbackService";

interface FeedbackAdminTabProps {
  feedbacks: FeedbackItem[];
  onRefresh: () => Promise<void> | void;
}

const CATEGORY_META: Record<
  FeedbackCategory,
  { label: string; badgeClass: string }
> = {
  saran: {
    label: "💡 Saran",
    badgeClass: "bg-sky-500/15 border-sky-500/35 text-sky-300",
  },
  kritik: {
    label: "📝 Kritik",
    badgeClass: "bg-amber-500/15 border-amber-500/35 text-amber-300",
  },
  ide_rute: {
    label: "🗺️ Ide Rute",
    badgeClass: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300",
  },
  lainnya: {
    label: "💬 Lainnya",
    badgeClass: "bg-white/10 border-white/20 text-gray-300",
  },
};

const STATUS_META: Record<
  FeedbackStatus,
  { label: string; badgeClass: string }
> = {
  unread: {
    label: "Belum Dibaca",
    badgeClass: "bg-[#C44341]/20 border-[#C44341]/50 text-[#ff8a88]",
  },
  read: {
    label: "Sudah Dibaca",
    badgeClass: "bg-blue-500/15 border-blue-500/35 text-blue-300",
  },
  resolved: {
    label: "Selesai",
    badgeClass: "bg-emerald-500/15 border-emerald-500/35 text-emerald-300",
  },
};

export default function FeedbackAdminTab({
  feedbacks,
  onRefresh,
}: FeedbackAdminTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | FeedbackStatus>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | FeedbackCategory>("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const totalCount = feedbacks.length;
  const unreadCount = feedbacks.filter((f) => f.status === "unread").length;
  const resolvedCount = feedbacks.filter((f) => f.status === "resolved").length;

  const formatDate = (isoString?: string) => {
    if (!isoString) return "-";
    try {
      return new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(isoString));
    } catch {
      return "-";
    }
  };

  const filteredFeedbacks = feedbacks.filter((item) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || item.pesan.toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === "all" ? true : item.status === statusFilter;

    const matchesCategory =
      categoryFilter === "all" ? true : item.kategori === categoryFilter;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const handleStatusChange = async (
    item: FeedbackItem,
    newStatus: FeedbackStatus
  ) => {
    if (!item.id) return;
    setUpdatingId(item.id);
    try {
      await updateFeedbackStatus(item.id, newStatus);
      await onRefresh();
      setNotification({
        type: "success",
        text: `Status masukan diubah menjadi ${STATUS_META[newStatus].label}.`,
      });
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error(err);
      setNotification({
        type: "error",
        text: "Gagal memperbarui status masukan.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (item: FeedbackItem) => {
    if (!item.id) return;
    if (
      !confirm(
        "Hapus masukan ini? Tindakan ini tidak bisa dibatalkan."
      )
    ) {
      return;
    }

    setUpdatingId(item.id);
    try {
      await deleteFeedback(item.id);
      await onRefresh();
      setNotification({
        type: "success",
        text: "Masukan berhasil dihapus.",
      });
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error(err);
      setNotification({
        type: "error",
        text: "Gagal menghapus masukan.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Notification Banner */}
      {notification && (
        <div
          className={`p-4 rounded-xl text-xs font-mono flex items-center justify-between border ${
            notification.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-red-500/15 border-red-500/40 text-red-300"
          }`}
        >
          <div className="flex items-center gap-2">
            <span>{notification.type === "success" ? "✅" : "⚠️"}</span>
            <span>{notification.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-gray-400 hover:text-white text-sm cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* 3 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-black/60 border border-white/15 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-gray-400">
            <span>TOTAL MASUKAN</span>
            <span className="text-base">💬</span>
          </div>
          <div
            className="text-3xl font-black text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {totalCount} <span className="text-xs font-normal text-gray-400">Pesan</span>
          </div>
          <p className="text-[11px] text-gray-400">
            Seluruh kritik, saran & ide rute dari form
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-black/60 border border-white/15 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-gray-400">
            <span>BELUM DIBACA</span>
            <span className="text-base">🔔</span>
          </div>
          <div
            className="text-3xl font-black text-[#C44341]"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {unreadCount} <span className="text-xs font-normal text-gray-400">Pesan Baru</span>
          </div>
          <p className="text-[11px] text-gray-400">
            Menunggu ditinjau oleh admin
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-black/60 border border-white/15 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-gray-400">
            <span>SUDAH SELESAI</span>
            <span className="text-base">✅</span>
          </div>
          <div
            className="text-3xl font-black text-emerald-400"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {resolvedCount} <span className="text-xs font-normal text-gray-400">Ditindaklanjuti</span>
          </div>
          <p className="text-[11px] text-gray-400">
            Masukan yang sudah selesai ditangani
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="flex-1 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari isi kritik atau saran..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-[#C44341] text-white text-xs font-mono placeholder:text-gray-500 outline-none"
          />

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as "all" | FeedbackCategory)
            }
            className="px-3.5 py-2.5 rounded-xl bg-black/60 border border-white/15 focus:border-[#C44341] text-white text-xs font-mono outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            <option value="saran">💡 Saran</option>
            <option value="kritik">📝 Kritik</option>
            <option value="ide_rute">🗺️ Ide Rute</option>
            <option value="lainnya">💬 Lainnya</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "Semua" },
              { id: "unread", label: "Belum Dibaca" },
              { id: "read", label: "Sudah Dibaca" },
              { id: "resolved", label: "Selesai" },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-2 rounded-xl text-xs font-mono transition-colors cursor-pointer ${
                statusFilter === st.id
                  ? "bg-[#C44341] text-white font-bold"
                  : "bg-white/5 text-gray-400 hover:text-white"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feedback List */}
      <div className="bg-black/55 backdrop-blur-md border border-white/20 rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <h3
            className="text-lg font-black uppercase text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Daftar Kritik & Saran ({filteredFeedbacks.length})
          </h3>
          <a
            href="/kritik-saran"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-mono text-[#E15A58] hover:underline"
          >
            Lihat Halaman Form ↗
          </a>
        </div>

        {filteredFeedbacks.length === 0 ? (
          <div className="p-12 text-center text-gray-500 font-mono text-xs">
            Belum ada kritik dan saran yang sesuai filter.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filteredFeedbacks.map((item) => {
              const catMeta =
                CATEGORY_META[item.kategori] || CATEGORY_META.lainnya;
              const statMeta =
                STATUS_META[item.status] || STATUS_META.unread;
              const isBusy = updatingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`p-5 space-y-3 transition-colors ${
                    item.status === "unread"
                      ? "bg-[#C44341]/[0.04]"
                      : "hover:bg-white/[0.02]"
                  }`}
                >
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${statMeta.badgeClass}`}
                      >
                        {statMeta.label}
                      </span>
                    </div>

                    <span className="text-[11px] font-mono text-gray-500">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  {/* Message Body */}
                  <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap bg-black/40 border border-white/10 rounded-xl p-4">
                    {item.pesan}
                  </p>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {item.status === "unread" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item, "read")}
                        className="px-3 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 text-[11px] font-mono font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        👁️ Tandai Dibaca
                      </button>
                    )}

                    {item.status !== "resolved" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item, "resolved")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        ✅ Tandai Selesai
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(item, "read")}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 text-[11px] font-mono transition-colors cursor-pointer disabled:opacity-50"
                      >
                        ↩️ Buka Kembali
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[11px] font-mono font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      🗑️ Hapus
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
