import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import FeedbackForm from "@/components/feedback/FeedbackForm";
import profileData from "@/data/profile.json";
import { ProfileData } from "@/types/profile";

const profile = profileData as ProfileData;

export const metadata: Metadata = {
  title: `Kritik & Saran — ${profile.site.name} Bekasi`,
  description: `Kirimkan kritik, saran, atau ide rute gowes untuk ${profile.site.name} Bekasi. Masukan kamu membantu kami bikin kegiatan gowes makin seru dan nyaman.`,
  openGraph: {
    title: `Kritik & Saran — ${profile.site.name}`,
    description: `Sampaikan kritik, saran, atau ide rute gowes untuk komunitas ${profile.site.name} Bekasi.`,
    url: "https://www.tibatibacyc.my.id/kritik-saran",
    siteName: profile.site.name,
  },
  alternates: {
    canonical: "https://www.tibatibacyc.my.id/kritik-saran",
  },
};

export default function KritikSaranPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#000000] text-white">
      <Header profile={profile} />

      <main className="flex-1 py-12 sm:py-20 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        {/* Subtle Background Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[320px] bg-[#C44341]/10 blur-[120px] pointer-events-none" />

        <div className="max-w-2xl mx-auto space-y-8 relative z-10">
          {/* Page Header */}
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-mono uppercase tracking-wider text-[#EAE6DD]">
              <span className="w-2 h-2 rounded-full bg-[#C44341]" />
              <span>Suara Komunitas</span>
            </div>

            <h1
              className="text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight text-white leading-none"
              style={{ fontFamily: "var(--font-display)" }}
            >
              KRITIK & <span className="text-[#C44341]">SARAN</span>
            </h1>

            <p className="text-sm sm:text-base text-gray-300 max-w-xl mx-auto leading-relaxed">
              Punya masukan soal rute gowes, titik kumpul, waktu riding, atau ide kegiatan bareng? Tulis di bawah ya, masukan bersifat anonim!
            </p>
          </div>

          {/* Feedback Form */}
          <FeedbackForm />
        </div>
      </main>

      <Footer profile={profile} />
    </div>
  );
}
