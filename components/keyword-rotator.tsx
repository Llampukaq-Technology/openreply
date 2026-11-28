"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

/**
 * White pill that cycles through example keywords ("LINK", "PRICE"…) in the
 * login showcase headline. Holds still for people who prefer reduced motion.
 */
export default function KeywordRotator({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (words.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(
      () => setIndex((current) => (current + 1) % words.length),
      2200
    );
    return () => window.clearInterval(id);
  }, [words.length]);

  return (
    <>
      <span className="sr-only">{words.join(", ")}</span>
      <span
        aria-hidden="true"
        className="inline-flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-1 text-accent shadow-sm"
      >
        <MessageCircle className="h-8 w-8 shrink-0" strokeWidth={2.25} />
        <span key={index} className="keyword-in">
          “{words[index]}”
        </span>
      </span>
    </>
  );
}
