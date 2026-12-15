"use client";

import React, { useState } from "react";
import JoinCommunityModal from "@/components/modal/JoinCommunityModal";

interface JoinWhatsappButtonProps {
  joinUrl?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export default function JoinWhatsappButton({
  joinUrl,
  className,
  style,
  children,
}: JoinWhatsappButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={className}
        style={style}
      >
        {children}
      </button>

      <JoinCommunityModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        joinUrl={joinUrl}
      />
    </>
  );
}
