"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import { signOutAction } from "@/lib/auth-actions";
import { useI18n } from "@/lib/i18n/provider";

const ITEM_CLASS =
  "flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-surface-hover disabled:opacity-60";

function SignOutButton() {
  const { t } = useI18n();
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={ITEM_CLASS}>
      <LogOut className="h-4 w-4 text-muted" aria-hidden="true" />
      {pending ? t("Signing out…") : t("Sign out")}
    </button>
  );
}

/**
 * The user's name at the top of the sidebar. Clicking it opens a small panel
 * with the profile link and "Sign out" (a disclosure, not an ARIA menu).
 */
export default function AccountMenu({
  userName,
  onNavigate,
}: {
  userName: string | null;
  onNavigate: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full min-w-0 items-center gap-3 rounded px-2 py-1.5 text-left hover:bg-surface-hover"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
          {userName ? (
            userName.charAt(0).toUpperCase()
          ) : (
            <UserRound className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <span
          className={`min-w-0 flex-1 truncate text-base font-semibold ${
            userName ? "text-foreground" : "text-muted"
          }`}
        >
          {userName ?? t("Add your name")}
        </span>
        <span className="sr-only">{t("Account options")}</span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {open && (
        <div
          id="account-menu"
          className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-lg border border-border bg-surface shadow-lg"
        >
          <Link
            href="/settings"
            onClick={() => {
              setOpen(false);
              onNavigate();
            }}
            className={ITEM_CLASS}
          >
            <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
            {t("Profile")}
          </Link>
          <form action={signOutAction} className="border-t border-border">
            <SignOutButton />
          </form>
        </div>
      )}
    </div>
  );
}
