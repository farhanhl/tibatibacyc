import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  getDocs,
  getDoc,
  setDoc,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { MerchandiseOrder, VendorPaymentData } from "@/types/merchandise";

const MERCHANDISE_ORDERS_COLLECTION = "merchandise_orders";
const VENDOR_PAYMENT_COLLECTION = "merchandise_settings";
const VENDOR_PAYMENT_DOC_ID = "vendor_payment";

/**
 * Menyimpan data pesanan merchandise ke Firestore
 */
export async function saveMerchandiseOrder(
  order: Omit<MerchandiseOrder, "id" | "createdAt" | "status"> & {
    status?: MerchandiseOrder["status"];
  }
): Promise<string> {
  try {
    const ordersRef = collection(db, MERCHANDISE_ORDERS_COLLECTION);
    const docRef = await addDoc(ordersRef, {
      ...order,
      statusPelajar: order.statusPelajar || (order.isPelajar ? "pelajar" : "bukan_pelajar"),
      isPelajar: order.statusPelajar === "pelajar" || order.isPelajar === true,
      pelajar: order.statusPelajar === "pelajar" ? "pelajar" : "bukan pelajar",
      status: order.status || "pending",
      createdAt: new Date().toISOString(),
      timestamp: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Gagal menyimpan order merchandise ke Firestore:", error);
    throw error;
  }
}

/**
 * Mengambil seluruh data pesanan merchandise untuk admin
 */
export async function getMerchandiseOrders(): Promise<MerchandiseOrder[]> {
  try {
    const ordersRef = collection(db, MERCHANDISE_ORDERS_COLLECTION);
    const q = query(ordersRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    const orders: MerchandiseOrder[] = [];
    snapshot.forEach((doc) => {
      orders.push({ id: doc.id, ...(doc.data() as Omit<MerchandiseOrder, "id">) });
    });
    return orders;
  } catch (error) {
    console.warn("Gagal mengambil data pesanan:", error);
    return [];
  }
}

/**
 * Berlangganan real-time listener untuk pesanan merchandise
 */
export function subscribeMerchandiseOrders(
  onUpdate: (orders: MerchandiseOrder[]) => void
): () => void {
  try {
    const ordersRef = collection(db, MERCHANDISE_ORDERS_COLLECTION);
    const q = query(ordersRef, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: MerchandiseOrder[] = [];
        snapshot.forEach((doc) => {
          list.push({ id: doc.id, ...(doc.data() as Omit<MerchandiseOrder, "id">) });
        });
        onUpdate(list);
      },
      (error) => {
        console.warn("Error listening to merchandise orders:", error);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn("Firestore subscription error:", err);
    return () => {};
  }
}

/**
 * Memperbarui status pesanan merchandise
 */
export async function updateMerchandiseOrderStatus(
  orderId: string,
  status: "pending" | "confirmed" | "completed" | "cancelled"
): Promise<void> {
  const docRef = doc(db, MERCHANDISE_ORDERS_COLLECTION, orderId);
  await updateDoc(docRef, {
    status,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Memperbarui data pesanan merchandise secara lengkap oleh admin
 */
export async function updateMerchandiseOrder(
  orderId: string,
  data: Partial<Omit<MerchandiseOrder, "id">>
): Promise<void> {
  const docRef = doc(db, MERCHANDISE_ORDERS_COLLECTION, orderId);
  await updateDoc(docRef, {
    ...data,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Menghapus pesanan merchandise
 */
export async function deleteMerchandiseOrder(orderId: string): Promise<void> {
  const docRef = doc(db, MERCHANDISE_ORDERS_COLLECTION, orderId);
  await deleteDoc(docRef);
}

/**
 * Mengambil data pembayaran ke vendor dari Firestore
 */
export async function getVendorPaymentData(): Promise<VendorPaymentData> {
  try {
    const docRef = doc(db, VENDOR_PAYMENT_COLLECTION, VENDOR_PAYMENT_DOC_ID);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        totalTagihanVendor: Number(data.totalTagihanVendor) || 0,
        sudahBayarVendor: Number(data.sudahBayarVendor) || 0,
        catatanVendor: typeof data.catatanVendor === "string" ? data.catatanVendor : "",
        updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
      };
    }
  } catch (error) {
    console.warn("Gagal mengambil data pembayaran vendor:", error);
  }
  return {
    totalTagihanVendor: 0,
    sudahBayarVendor: 0,
    catatanVendor: "",
  };
}

/**
 * Menyimpan data pembayaran ke vendor ke Firestore
 */
export async function saveVendorPaymentData(
  data: VendorPaymentData
): Promise<void> {
  const docRef = doc(db, VENDOR_PAYMENT_COLLECTION, VENDOR_PAYMENT_DOC_ID);
  await setDoc(
    docRef,
    {
      totalTagihanVendor: Math.max(0, Number(data.totalTagihanVendor) || 0),
      sudahBayarVendor: Math.max(0, Number(data.sudahBayarVendor) || 0),
      catatanVendor: (data.catatanVendor || "").trim(),
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

/**
 * Format teks konfirmasi pemesanan untuk dikirim melalui WhatsApp
 */
export function formatWhatsAppOrderMessage(order: {
  nama: string;
  whatsapp: string;
  ukuran: string;
  qty: number;
  hargaSatuan: number;
  totalHarga: number;
  catatan?: string;
  orderId?: string;
  statusPelajar?: string;
  isPelajar?: boolean;
}): string {
  const formattedTotal = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(order.totalHarga);

  const formattedSatuan = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(order.hargaSatuan);

  const isPelajar = order.statusPelajar === "pelajar" || order.isPelajar === true;

  let message = `*HALO ADMIN TIBA-TIBA CYCLING*\n`;
  message += `Saya ingin konfirmasi pemesanan *Tactical Riding Vest Tiba-Tiba Cycling*:\n\n`;
  if (order.orderId) {
    message += `🏷️ *No. Pesanan:* #${order.orderId}\n`;
  }
  message += `👤 *Nama Pemesan:* ${order.nama}\n`;
  message += `📱 *No. WhatsApp:* ${order.whatsapp}\n`;
  message += `🎓 *Kategori:* ${isPelajar ? "Pelajar / Mahasiswa" : "Bukan Pelajar / Umum"}\n`;
  message += `📏 *Ukuran (Size):* ${order.ukuran}\n`;
  message += `🧵 *Spesifikasi:* Bahan Ripstop • Pakai Furing • Bordir Belakang • Sablon DTF Depan\n`;
  message += `📦 *Jumlah:* ${order.qty} pcs (${formattedSatuan} / pcs)\n`;
  message += `💰 *Estimasi Total:* *${formattedTotal}*\n`;

  if (order.catatan && order.catatan.trim()) {
    message += `📝 *Catatan Tambahan:* ${order.catatan.trim()}\n`;
  }

  message += `\nMohon info rekening pembayaran / DP dan konfirmasi pesanannya ya min. Terima kasih! 🚴💨`;

  return message;
}
