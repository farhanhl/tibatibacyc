export type FeedbackCategory = "saran" | "kritik" | "ide_rute" | "lainnya";

export type FeedbackStatus = "unread" | "read" | "resolved";

export interface FeedbackItem {
  id?: string;
  nama?: string;
  kontak?: string;
  kategori: FeedbackCategory;
  pesan: string;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt?: string;
}
