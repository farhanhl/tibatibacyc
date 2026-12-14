import type { Metadata } from "next";
import LiveGowesClient from "@/components/live-gowes/LiveGowesClient";
import profileData from "@/data/profile.json";
import { ProfileData } from "@/types/profile";

const profile = profileData as ProfileData;

export const metadata: Metadata = {
  title: `Live Gowes Bareng — ${profile.site.name} Bekasi`,
  description: `Pantau lokasi teman gowes ${profile.site.name} Bekasi secara real-time di peta, arahkan jalur antar rider, dan menuju destinasi gowes komunitas.`,
  openGraph: {
    title: `Live Gowes Bareng — ${profile.site.name}`,
    description: `Live tracking lokasi pesepeda ${profile.site.name} Bekasi lengkap dengan navigasi antar rider & destinasi gowes.`,
    url: "https://www.tibatibacyc.my.id/live-gowes",
    siteName: profile.site.name,
  },
  alternates: {
    canonical: "https://www.tibatibacyc.my.id/live-gowes",
  },
};

export default function LiveGowesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-black text-white">
      <LiveGowesClient profile={profile} />
    </div>
  );
}
