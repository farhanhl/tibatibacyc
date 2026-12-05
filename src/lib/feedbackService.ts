import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { FeedbackItem, FeedbackStatus } from "@/types/feedback";

const FEEDBACKS_COLLECTION = "feedbacks";

/**
 * Menyimpan kritik dan saran baru ke Firestore
 */
export async function saveFeedback(
  data: Omit<FeedbackItem, "id" | "createdAt" | "status" | "nama" | "kontak">
): Promise<string> {
  const feedbacksRef = collection(db, FEEDBACKS_COLLECTION);
  const docRef = await addDoc(feedbacksRef, {
    kategori: data.kategori || "saran",
    pesan: data.pesan.trim(),
    status: "unread",
    createdAt: new Date().toISOString(),
    timestamp: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Mengambil seluruh daftar kritik dan saran untuk admin
 */
export async function getFeedbacks(): Promise<FeedbackItem[]> {
  try {
    const feedbacksRef = collection(db, FEEDBACKS_COLLECTION);
    const q = query(feedbacksRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const items: FeedbackItem[] = [];
    snapshot.forEach((docSnap) => {
      items.push({
        id: docSnap.id,
        ...(docSnap.data() as Omit<FeedbackItem, "id">),
      });
    });
    return items;
  } catch (error) {
    console.warn("Gagal mengambil data kritik & saran:", error);
    return [];
  }
}

/**
 * Memperbarui status kritik dan saran (unread / read / resolved)
 */
export async function updateFeedbackStatus(
  feedbackId: string,
  status: FeedbackStatus
): Promise<void> {
  const docRef = doc(db, FEEDBACKS_COLLECTION, feedbackId);
  await updateDoc(docRef, {
    status,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Menghapus kritik dan saran
 */
export async function deleteFeedback(feedbackId: string): Promise<void> {
  const docRef = doc(db, FEEDBACKS_COLLECTION, feedbackId);
  await deleteDoc(docRef);
}
