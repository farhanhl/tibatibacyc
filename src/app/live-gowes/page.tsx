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
  title: `Live Gowes ${profile.site.name}`,
  description:
    "Pantau posisi teman gowes Tiba-Tiba Cycling secara langsung di peta. Isi nama, aktifkan GPS, lalu tap rider atau destinasi untuk melihat jalur.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: `${SITE_URL}/live-gowes`,
    siteName: profile.site.name,
    title: `Live Gowes ${profile.site.name}`,
    description:
      "Pantau posisi teman gowes Tiba-Tiba Cycling secara langsung di peta. Isi nama, aktifkan GPS, lalu tap rider atau destinasi untuk melihat jalur.",
    images: [
      {
        url: `${SITE_URL}/images/og-live-gowes.jpg`,
        secureUrl: `${SITE_URL}/images/og-live-gowes.jpg`,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: `Live Gowes ${profile.site.name}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `Live Gowes ${profile.site.name}`,
    description:
      "Pantau posisi teman gowes Tiba-Tiba Cycling secara langsung di peta. Isi nama, aktifkan GPS, lalu tap rider atau destinasi untuk melihat jalur.",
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
