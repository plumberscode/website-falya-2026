"use client";

import React from "react";
import { FALYA_CONTACT } from "@/lib/data/menuData";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";

export default function WhatsAppFAB() {
  return (
    <a
      href={`https://wa.me/${FALYA_CONTACT.whatsappNumber}?text=Halo%20Admin%20Falya,%20saya%20ingin%20bertanya.`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 flex items-center justify-center bg-[#25D366] hover:bg-[#128C7E] text-white rounded-full w-12 h-12 sm:w-auto sm:h-auto sm:px-5 sm:py-3 sm:gap-2 shadow-lg shadow-[#25D366]/30 transition-transform hover:scale-105"
      aria-label="Chat Admin via WhatsApp"
    >
      <WhatsAppIcon className="w-6 h-6 sm:w-5 sm:h-5" />
      <span className="hidden sm:inline font-semibold text-sm">Chat Admin</span>
    </a>
  );
}
