"use client";

import { useState, useTransition } from "react";
import { Languages } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { setLocale } from "@/lib/i18n/actions";
import { useI18n } from "@/lib/i18n/provider";

const OPTIONS: ReadonlyArray<{ value: Locale; label: string; name: string }> = [
  { value: "es", label: "ES", name: "Español" },
  { value: "en", label: "EN", name: "English" },
];

/** Compact ES / EN segmented control, same cookie as LanguageSwitcher. */
export default function LocaleToggle() {
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col items-end gap-1">
      <div
        role="group"
        aria-label={t("Language")}
        className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface p-1"
      >
        <Languages className="mx-1.5 h-4 w-4 text-muted" aria-hidden="true" />
        {OPTIONS.map((option) => {
          const active = option.value === locale;
          return (
            <button
              key={option.value}
              type="button"
              lang={option.value}
              title={option.name}
              aria-pressed={active}
              disabled={pending}
              onClick={() => {
                if (active) return;
                setFailed(false);
                startTransition(async () => {
                  try {
                    await setLocale(option.value);
                  } catch {
                    setFailed(true);
                  }
                });
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60 ${
                active
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {failed && (
        <p role="alert" className="text-xs text-error">
          {t("Could not change language. Please try again.")}
        </p>
      )}
    </div>
  );
}
