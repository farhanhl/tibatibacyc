export type FeedbackStatus = "unread" | "read" | "resolved";

export interface FeedbackItem {
  id?: string;
  nama?: string;
  kontak?: string;
  pesan: string;
  status: FeedbackStatus;
  createdAt: string;
  updatedAt?: string;
}
