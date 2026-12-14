import type { Metadata } from "next";
import LiveGowesClient from "@/components/live-gowes/LiveGowesClient";
import profileData from "@/data/profile.json";
import { ProfileData } from "@/types/profile";

const profile = profileData as ProfileData;
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL &&
  !process.env.NEXT_PUBLIC_SITE_URL.includes("localhost")
    ? process.env.NEXT_PUBLIC_SITE_URL
    : "https://www.tibatibacyc.my.id";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `📍 Live Gowes Bareng — ${profile.site.name} Bekasi`,
  description:
    "Pantau posisi teman gowes Tiba-Tiba Cycling Bekasi secara real-time di peta! Cukup isi nama & aktifkan GPS — tap rider untuk arahkan jalur atau langsung navigasi ke destinasi gowes.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: `${SITE_URL}/live-gowes`,
    siteName: `${profile.site.name} Bekasi`,
    title: `📍 Live Gowes Bareng — ${profile.site.name} Bekasi`,
    description:
      "Pantau posisi teman gowes Tiba-Tiba Cycling Bekasi secara real-time di peta! Tap rider untuk lihat jalur atau langsung arahkan ke destinasi gowes.",
    images: [
      {
        url: `${SITE_URL}/images/og-live-gowes.jpg`,
        secureUrl: `${SITE_URL}/images/og-live-gowes.jpg`,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: `Live Gowes Bareng — ${profile.site.name} Bekasi`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `📍 Live Gowes Bareng — ${profile.site.name} Bekasi`,
    description:
      "Pantau posisi teman gowes Tiba-Tiba Cycling Bekasi secara real-time di peta! Tap rider untuk lihat jalur atau langsung arahkan ke destinasi gowes.",
    images: [`${SITE_URL}/images/og-live-gowes.jpg`],
  },
  alternates: {
    canonical: `${SITE_URL}/live-gowes`,
  },
};

export default function LiveGowesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <LiveGowesClient profile={profile} />
    </div>
  );
}
