"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, LogIn, Mail, type LucideIcon } from "lucide-react";
import type { StaticMessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import { submitLogin, type LoginError, type LoginFormState } from "./actions";

const ERROR_MESSAGES: Record<LoginError, StaticMessageKey> = {
  invalid_email: "Enter a valid email address.",
  invalid_credentials: "Incorrect email or password.",
  rate_limited: "Too many attempts. Wait a few minutes and try again.",
  unavailable: "Sign-in is off on this demo",
};

const INITIAL_STATE: LoginFormState = { error: null };

type Mode = "password" | "link";
type Intent = Mode | "reset";

const TABS: ReadonlyArray<{ mode: Mode; label: StaticMessageKey; icon: LucideIcon }> = [
  { mode: "password", label: "Password", icon: KeyRound },
  { mode: "link", label: "Email link", icon: Mail },
];

const INPUT_CLASS =
  "w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-foreground placeholder:text-zinc-400 transition-colors focus:border-accent/50 focus:outline-none";
const PRIMARY_BUTTON_CLASS =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60";

function RequiredLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
      {children}
      <span className="ml-0.5 text-error" aria-hidden="true">
        *
      </span>
    </label>
  );
}

export default function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const { t } = useI18n();
  const [state, formAction, pending] = useActionState(submitLogin, INITIAL_STATE);
  const formRef = useRef<HTMLFormElement>(null);
  const tabRefs = useRef<Record<Mode, HTMLButtonElement | null>>({ password: null, link: null });
  // Controlled so the email survives a failed attempt and a tab switch; React
  // resets the uncontrolled password field after each submit.
  const [email, setEmail] = useState("");
  const [mode, setMode] = useState<Mode>("password");
  const [showPassword, setShowPassword] = useState(false);
  const [intent, setIntent] = useState<Intent>("password");
  // An error belongs to the tab it came from; switching tabs hides it.
  const [dismissedState, setDismissedState] = useState<LoginFormState | null>(null);

  function selectMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setDismissedState(state);
  }

  function onTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next: Mode = mode === "password" ? "link" : "password";
    selectMode(next);
    tabRefs.current[next]?.focus();
  }

  // "Forgot your password?" sits inside the password tab, whose submit button
  // is the password sign-in, so it posts the form itself without the password.
  function requestResetLink() {
    const form = formRef.current;
    if (!form) return;
    const data = new FormData(form);
    data.set("intent", "reset");
    data.delete("password");
    setIntent("reset");
    startTransition(() => formAction(data));
  }

  const busy = (value: Intent) => pending && intent === value;
  const error = state !== dismissedState ? state.error : null;

  return (
    <div className="mt-6">
      <div
        role="tablist"
        aria-label={t("Sign-in method")}
        className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1"
      >
        {TABS.map(({ mode: tabMode, label, icon: Icon }) => {
          const selected = mode === tabMode;
          return (
            <button
              key={tabMode}
              ref={(element) => {
                tabRefs.current[tabMode] = element;
              }}
              type="button"
              role="tab"
              id={`login-tab-${tabMode}`}
              aria-selected={selected}
              aria-controls="login-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => selectMode(tabMode)}
              onKeyDown={onTabKeyDown}
              className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                selected
                  ? "border-accent/30 bg-accent/10 text-accent"
                  : "border-transparent text-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t(label)}
            </button>
          );
        })}
      </div>

      <form
        ref={formRef}
        id="login-panel"
        role="tabpanel"
        aria-labelledby={`login-tab-${mode}`}
        action={formAction}
        onSubmit={() => setIntent(mode)}
        className="mt-5 space-y-4"
      >
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <input type="hidden" name="intent" value={mode} />

        <div className="space-y-1.5">
          <RequiredLabel htmlFor="email">{t("Email")}</RequiredLabel>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("example@companyname.com")}
            className={INPUT_CLASS}
          />
        </div>

        {mode === "password" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <RequiredLabel htmlFor="password">{t("Password")}</RequiredLabel>
              <button
                type="button"
                onClick={requestResetLink}
                disabled={pending}
                className="text-sm font-medium text-accent hover:underline hover:underline-offset-4 disabled:opacity-60"
              >
                {busy("reset") ? t("Sending…") : t("Forgot your password?")}
              </button>
            </div>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                maxLength={128}
                className={`${INPUT_CLASS} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? t("Hide password") : t("Show password")}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            {t("We'll email you a sign-in link. Use it too if you don't have a password yet.")}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-error/20 bg-error/10 px-4 py-2.5 text-sm text-error"
          >
            {t(ERROR_MESSAGES[error])}
          </p>
        )}

        {mode === "password" ? (
          <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {busy("password") ? t("Signing in…") : t("Sign in")}
          </button>
        ) : (
          <button type="submit" disabled={pending} className={PRIMARY_BUTTON_CLASS}>
            <Mail className="h-4 w-4" aria-hidden="true" />
            {busy("link") ? t("Sending…") : t("Email me a magic link")}
          </button>
        )}
      </form>
    </div>
  );
}
