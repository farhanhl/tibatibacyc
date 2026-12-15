"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ProfileData } from "@/types/profile";

interface HeaderProps {
  profile: ProfileData;
}

export default function Header({ profile }: HeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isHomePage = pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const primaryNavLinks = [
    { label: "Home", href: isHomePage ? "#home" : "/" },
    { label: "Tentang", href: isHomePage ? "#about" : "/#about" },
    { label: "Kegiatan", href: isHomePage ? "#events" : "/#events" },
    { label: "Peta Rute", href: isHomePage ? "#route-map" : "/#route-map" },
    { label: "Cuaca Gowes", href: isHomePage ? "#cuaca" : "/#cuaca" },
  ];

  const moreNavLinks: { label: string; href: string; external?: boolean }[] = [
    { label: "Live Gowes", href: "/live-gowes" },
    { label: "Dokumentasi", href: "/dokumentasi" },
    { label: "Twibbon", href: "/twibbon" },
    { label: "Game", href: "https://tibatibacyc-game.vercel.app/", external: true },
    { label: "Kritik & Saran", href: "/kritik-saran" },
  ];

  const allMobileNavLinks = [
    ...primaryNavLinks,
    ...moreNavLinks,
  ];

  const isLinkActive = (href: string) => {
    if (href === "/live-gowes") return pathname.startsWith("/live-gowes");
    if (href === "/dokumentasi") return pathname.startsWith("/dokumentasi");
    if (href === "/twibbon") return pathname === "/twibbon";
    if (href === "/kritik-saran") return pathname === "/kritik-saran";
    return false;
  };

  const isMoreActive = moreNavLinks.some((item) => isLinkActive(item.href));

  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isHomePage) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash) {
        history.replaceState(null, "", window.location.pathname);
      }
    }
    setIsMobileMenuOpen(false);
    setIsMoreMenuOpen(false);
  };

  const handleNavClick = () => {
    setIsMobileMenuOpen(false);
    setIsMoreMenuOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-300 ${isScrolled
        ? "bg-black/95 backdrop-blur-md shadow-2xl border-b border-white/15"
        : "bg-black/75 backdrop-blur-md border-b border-white/10"
        }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
        {/* Brand Logo & Name */}
        <Link
          href={isHomePage ? "#home" : "/"}
          onClick={handleHomeClick}
          className="flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-[#C44341] rounded-sm p-1 cursor-pointer shrink-0"
        >
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border-2 border-[#C44341] bg-black shrink-0">
            <Image
              src="/images/logo.webp"
              alt={`${profile.site.name} Logo`}
              fill
              sizes="(max-width: 640px) 36px, 40px"
              className="object-cover"
              priority
            />
          </div>
          <div className="flex flex-col">
            <span
              className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase leading-none group-hover:text-[#C44341] transition-colors whitespace-nowrap"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {profile.site.name}
            </span>
            <span className="text-[10px] font-mono tracking-widest text-[#C44341] font-bold uppercase whitespace-nowrap">
              Bekasi • Est. {profile.site.founded}
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 lg:gap-2" aria-label="Main Navigation">
          {primaryNavLinks.map((link) => {
            const isActive = isLinkActive(link.href);
            const isHashLink = link.href.includes("#");

            if (!isHashLink) {
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`px-2.5 lg:px-3 py-2 text-xs lg:text-sm font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${isActive
                    ? "text-[#C44341] bg-white/5 border-b-2 border-[#C44341]"
                    : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                    }`}
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {link.label}
                </Link>
              );
            }

            return (
              <a
                key={link.label}
                href={link.href}
                onClick={link.href === "#home" ? handleHomeClick : undefined}
                className={`px-2.5 lg:px-3 py-2 text-xs lg:text-sm font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${isActive
                  ? "text-[#C44341] bg-white/5 border-b-2 border-[#C44341]"
                  : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                  }`}
                style={{ fontFamily: "var(--font-display)" }}
              >
                {link.label}
              </a>
            );
          })}

          {/* Dropdown Lainnya */}
          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setIsMoreMenuOpen((prev) => !prev)}
              aria-expanded={isMoreMenuOpen}
              aria-haspopup="menu"
              className={`px-2.5 lg:px-3 py-2 text-xs lg:text-sm font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${isMoreActive || isMoreMenuOpen
                ? "text-[#C44341] bg-white/5"
                : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                }`}
              style={{ fontFamily: "var(--font-display)" }}
            >
              <span>Lainnya</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-200 ${isMoreMenuOpen ? "rotate-180" : ""
                  }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {isMoreMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 rounded-xl bg-[#12141A] border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.95)] py-1.5 z-50 animate-in fade-in slide-in-from-top-1 duration-150"
              >
                {moreNavLinks.map((item) => {
                  const isActive = isLinkActive(item.href);
                  const isHashLink = item.href.includes("#");

                  if (item.external) {
                    return (
                      <a
                        key={item.label}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleNavClick}
                        role="menuitem"
                        className="flex items-center justify-between gap-2.5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5 transition-colors"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        <span>{item.label}</span>
                        <span className="text-[10px] opacity-60">↗</span>
                      </a>
                    );
                  }

                  if (!isHashLink) {
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={handleNavClick}
                        role="menuitem"
                        className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors ${isActive
                          ? "text-[#C44341] bg-white/10"
                          : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                          }`}
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        <span>{item.label}</span>
                      </Link>
                    );
                  }

                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={handleNavClick}
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5 transition-colors"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      <span>{item.label}</span>
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Desktop Right: Social + CTA */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {/* Instagram */}
          {profile.social.instagram.url && (
            <a
              href={profile.social.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram Tiba-Tiba Cycling"
              className="p-2 text-[#EAE6DD] hover:text-[#C44341] transition-colors rounded-sm hover:bg-white/5"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </a>
          )}

          {/* TikTok */}
          {profile.social.tiktok.url && (
            <a
              href={profile.social.tiktok.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok Tiba-Tiba Cycling"
              className="p-2 text-[#EAE6DD] hover:text-[#C44341] transition-colors rounded-sm hover:bg-white/5"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
              </svg>
            </a>
          )}

          {/* CTA Button */}
          <a
            href={isHomePage ? "#join" : "/#join"}
            className="inline-flex items-center justify-center px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#C44341] hover:bg-[#A93434] text-white rounded-sm transition-colors shadow-xs whitespace-nowrap shrink-0"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Gabung Gowes
          </a>
        </div>

        {/* Mobile Hamburger Button */}
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? "Tutup menu" : "Buka menu navigasi"}
          className="md:hidden p-2 text-[#EAE6DD] hover:text-[#C44341] focus:outline-none focus:ring-2 focus:ring-[#C44341] rounded-sm"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Drawer / Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-black/95 backdrop-blur-xl border-b border-white/10 px-4 pt-2 pb-6 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <nav className="flex flex-col space-y-1">
            {allMobileNavLinks.map((link) => {
              const isActive = isLinkActive(link.href);
              const isHashLink = link.href.includes("#");
              const isExternal = "external" in link && link.external;

              if (isExternal) {
                return (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleNavClick}
                    className="flex items-center justify-between px-3 py-2.5 text-base font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    <span>{link.label}</span>
                    <span className="text-xs opacity-60">↗</span>
                  </a>
                );
              }

              if (!isHashLink) {
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={handleNavClick}
                    className={`px-3 py-2.5 text-base font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer ${isActive
                      ? "text-[#C44341] bg-white/10"
                      : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                      }`}
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {link.label}
                  </Link>
                );
              }

              return (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={link.href === "#home" ? handleHomeClick : handleNavClick}
                  className={`px-3 py-2.5 text-base font-bold uppercase tracking-wider rounded-sm transition-colors cursor-pointer ${isActive
                    ? "text-[#C44341] bg-white/10"
                    : "text-[#EAE6DD] hover:text-[#C44341] hover:bg-white/5"
                    }`}
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {profile.social.instagram.url && (
                <a
                  href={profile.social.instagram.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-[#EAE6DD] hover:text-[#C44341] transition-colors"
                  aria-label="Instagram"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a>
              )}
              {profile.social.tiktok.url && (
                <a
                  href={profile.social.tiktok.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-[#EAE6DD] hover:text-[#C44341] transition-colors"
                  aria-label="TikTok"
                >
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                  </svg>
                </a>
              )}
            </div>

            <a
              href={isHomePage ? "#join" : "/#join"}
              onClick={handleNavClick}
              className="inline-flex items-center justify-center px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#C44341] text-white rounded-sm"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Join Sekarang
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
