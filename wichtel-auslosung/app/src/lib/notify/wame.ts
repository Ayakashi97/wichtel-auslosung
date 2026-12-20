/** Lokaler Fallback ohne API (kein Ban-Risiko): Link öffnet WhatsApp mit vorausgefülltem Text. */
export const waMeLink = (phoneE164: string, text: string) =>
  `https://wa.me/${phoneE164.replace(/^\+/, '')}?text=${encodeURIComponent(text)}`;
