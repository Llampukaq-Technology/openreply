"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";

const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

type Status =
  | "saved"
  | "saved_signed_out"
  | "mismatch"
  | "too_short"
  | "too_long"
  | "error";

const INPUT_CLASS =
  "w-full rounded border border-border bg-surface px-4 py-2 pr-11 text-sm text-foreground outline-none transition-colors focus:border-accent/40";

/**
 * Create or change the password for email + password sign-in. Lives in
 * Settings > Profile; "Forgot your password?" on the login page sends people
 * here (/settings#password) through a magic link.
 */
export default function PasswordSettings({
  initialHasPassword,
}: {
  initialHasPassword: boolean;
}) {
  const { t } = useI18n();
  const [hasPassword, setHasPassword] = useState(initialHasPassword);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Settings renders a skeleton first, so the browser cannot jump to
  // #password on load; do it once this form exists.
  useEffect(() => {
    if (window.location.hash !== "#password") return;
    document.getElementById("password")?.scrollIntoView({ block: "center" });
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < MIN_LENGTH) return setStatus("too_short");
    if (password.length > MAX_LENGTH) return setStatus("too_long");
    if (password !== confirmation) return setStatus("mismatch");

    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = await res.json();
      if (payload.success) {
        setHasPassword(true);
        setPassword("");
        setConfirmation("");
        setStatus(payload.data.signedOutSessions > 0 ? "saved_signed_out" : "saved");
      } else if (payload.error === "too_short" || payload.error === "too_long") {
        setStatus(payload.error);
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  }

  const isError = status !== null && status !== "saved" && status !== "saved_signed_out";
  const message =
    status === "saved"
      ? t("Password saved.")
      : status === "saved_signed_out"
        ? t("Password saved. Your other devices were signed out.")
        : status === "mismatch"
          ? t("Passwords don't match.")
          : status === "too_short"
            ? t("Use at least {min} characters.", { min: MIN_LENGTH })
            : status === "too_long"
              ? t("Use {max} characters or fewer.", { max: MAX_LENGTH })
              : status === "error"
                ? t("Could not save your password.")
                : t("At least {min} characters. Saving it signs out your other devices.", {
                    min: MIN_LENGTH,
                  });

  return (
    <form
      id="password"
      onSubmit={save}
      className="mt-6 scroll-mt-24 space-y-3 border-t border-border pt-6"
    >
      <div>
        <h3 className="text-sm font-semibold text-foreground">{t("Password")}</h3>
        <p className="mt-1 text-sm text-muted">
          {hasPassword
            ? t("Change the password you use to sign in.")
            : t("Create a password to sign in without waiting for the email link.")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="new-password" className="block text-sm font-medium text-foreground">
            {t("New password")}
          </label>
          <div className="relative">
            <input
              ref={inputRef}
              id="new-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={MIN_LENGTH}
              maxLength={MAX_LENGTH}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setStatus(null);
              }}
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? t("Hide password") : t("Show password")}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="confirm-password"
            className="block text-sm font-medium text-foreground"
          >
            {t("Confirm password")}
          </label>
          <input
            id="confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            maxLength={MAX_LENGTH}
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setStatus(null);
            }}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p
          role={isError ? "alert" : undefined}
          aria-live="polite"
          className={`text-sm ${isError ? "text-error" : status ? "text-success" : "text-muted"}`}
        >
          {message}
        </p>
        <button
          type="submit"
          disabled={busy || !password || !confirmation}
          className="shrink-0 rounded bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {busy ? t("Saving…") : hasPassword ? t("Change password") : t("Create password")}
        </button>
      </div>
    </form>
  );
}
