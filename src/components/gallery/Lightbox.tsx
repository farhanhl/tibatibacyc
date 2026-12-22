"use client";

import React, { useEffect, useCallback, useState } from "react";
import LoadingImage from "@/components/ui/LoadingImage";

export interface LightboxImage {
  src: string;
  alt?: string;
  title?: string;
  caption?: string;
  category?: string;
}

interface LightboxProps {
  isOpen: boolean;
  images: LightboxImage[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

export default function Lightbox({
  isOpen,
  images,
  currentIndex,
  onClose,
  onNavigate,
}: LightboxProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const currentImage = images[currentIndex];
  const hasMultiple = images.length > 1;
  const isCurrentLoaded = Boolean(currentImage && loadedSrc === currentImage.src);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && hasMultiple) {
        onNavigate((currentIndex - 1 + images.length) % images.length);
      } else if (e.key === "ArrowRight" && hasMultiple) {
        onNavigate((currentIndex + 1) % images.length);
      }
    },
    [isOpen, hasMultiple, currentIndex, images.length, onClose, onNavigate]
  );

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen || !currentImage) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image Lightbox"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4 sm:p-6 md:p-8"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Bar: Close button */}
      <div className="absolute top-4 right-4 z-20">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lightbox (Esc)"
          className="p-2.5 bg-black/60 hover:bg-[#C44341] text-white rounded-sm border border-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C44341]"
        >
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Main Image Container (Natural Aspect Ratio, Responsive) */}
      <div className="relative w-full max-w-5xl flex flex-col items-center justify-center">
        <div className="relative inline-flex items-center justify-center max-w-full rounded-xl overflow-hidden border border-white/20 shadow-2xl bg-black group">
          <LoadingImage
            src={currentImage.src}
            alt={currentImage.alt || currentImage.title || "Tiba-Tiba Cycling Gallery"}
            width={1600}
            height={1200}
            wrapperClassName={
              isCurrentLoaded
                ? "flex items-center justify-center"
                : "min-w-[260px] min-h-[220px] sm:min-w-[360px] sm:min-h-[260px] flex items-center justify-center"
            }
            className="block w-auto h-auto max-w-[calc(100vw-2rem)] sm:max-w-[85vw] lg:max-w-[960px] max-h-[64vh] sm:max-h-[72vh] object-contain transition-all duration-300"
            sizes="(max-width: 640px) 95vw, (max-width: 1024px) 85vw, 960px"
            onLoad={() => setLoadedSrc(currentImage.src)}
            priority
          />

          {/* Overlaid Image Slide Arrows */}
          {hasMultiple && (
            <>
              <button
                type="button"
                aria-label="Foto Sebelumnya"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate((currentIndex - 1 + images.length) % images.length);
                }}
                className="cursor-pointer absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-10 p-2 sm:p-2.5 bg-black/60 hover:bg-[#C44341] text-white rounded-full border border-white/20 backdrop-blur-md transition-all shadow-lg hover:scale-110"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Foto Berikutnya"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate((currentIndex + 1) % images.length);
                }}
                className="cursor-pointer absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-10 p-2 sm:p-2.5 bg-black/60 hover:bg-[#C44341] text-white rounded-full border border-white/20 backdrop-blur-md transition-all shadow-lg hover:scale-110"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </>
          )}

          {/* Badge count on image */}
          {hasMultiple && (
            <div className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded text-xs font-mono font-bold text-white border border-white/20 shadow-md">
              {currentIndex + 1} / {images.length}
            </div>
          )}
        </div>

        {/* Thumbnail Slider Strip for Multiple Photos */}
        {hasMultiple && (
          <div className="mt-3 flex items-center justify-center gap-2.5 overflow-x-auto no-scrollbar py-1 max-w-full">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onNavigate(idx);
                }}
                aria-label={`Lihat foto ${idx + 1}`}
                className={`cursor-pointer relative w-12 h-16 rounded-md overflow-hidden transition-all duration-200 shrink-0 ${
                  idx === currentIndex
                    ? "border-2 border-[#C44341] scale-105 shadow-lg shadow-[#C44341]/30"
                    : "border border-white/20 opacity-60 hover:opacity-100 hover:border-white/50"
                }`}
              >
                <LoadingImage
                  src={img.src}
                  alt={`Thumbnail ${idx + 1}`}
                  fill
                  className="object-cover"
                  sizes="48px"
                  spinnerSize="sm"
                />
              </button>
            ))}
          </div>
        )}

        {/* Caption info below image */}
        {(currentImage.title || currentImage.caption) && (
          <div className="mt-2.5 text-center max-w-md w-full px-4 py-2 bg-black/60 backdrop-blur-md rounded-md border border-white/15 shadow-xl">
            {currentImage.title && (
              <h3 className="text-white font-bold text-sm sm:text-base uppercase tracking-wide" style={{ fontFamily: "var(--font-display)" }}>
                {currentImage.title}
              </h3>
            )}
            {currentImage.caption && (
              <p className="text-xs sm:text-sm text-[#EAE6DD] mt-0.5 line-clamp-2 font-medium">
                {currentImage.caption}
              </p>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
