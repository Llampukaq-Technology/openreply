import {
  ArrowRight,
  Clapperboard,
  Hash,
  Inbox,
  Link2,
  Mail,
  MailCheck,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  CircleDashed,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { DemoNotice } from "@/components/demo-notice";
import KeywordRotator from "@/components/keyword-rotator";
import LocaleToggle from "@/components/locale-toggle";
import { EMAIL_PROVIDER_ID, auth, signIn } from "@/lib/auth";
import { isPublicDemoHost } from "@/lib/env";
import type { Locale, StaticMessageKey } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { getCampaignTemplate } from "@/lib/templates/campaign-templates";
import { redirect } from "next/navigation";

const LLAMPUKAQ_URL = "https://llampukaq.com";
const MEMBERSHIP_URL = "https://llampukaq.com/productos/commently";

// Example keywords for the showcase headline. They are sample campaign
// content, not interface copy, so they live here instead of the catalogs.
const SHOWCASE_KEYWORDS: Record<Locale, string[]> = {
  es: ["PRECIO", "LINK", "INFO", "GUÍA"],
  en: ["LINK", "PRICE", "INFO", "GUIDE"],
  "zh-TW": ["連結", "價格", "資訊", "攻略"],
};

const TRIGGERS: ReadonlyArray<{ label: StaticMessageKey; icon: LucideIcon }> = [
  { label: "Post comments", icon: MessageCircle },
  { label: "Reels", icon: Clapperboard },
  { label: "Story replies", icon: CircleDashed },
  { label: "Direct messages", icon: Send },
];

const FEATURES: ReadonlyArray<{
  title: StaticMessageKey;
  body: StaticMessageKey;
  icon: LucideIcon;
}> = [
  {
    title: "Keyword replies",
    body: "One or more keywords per post, with an optional public reply under the comment.",
    icon: Hash,
  },
  {
    title: "Tracked links",
    body: "See clicks and CTR for each campaign to know which content sells.",
    icon: Link2,
  },
  {
    title: "Follow gate",
    body: "Send the link only after the person follows your account.",
    icon: UserPlus,
  },
  {
    title: "Inbox and logs",
    body: "Reply to DMs from the dashboard and review every send with its reason.",
    icon: Inbox,
  },
];

export async function generateMetadata() {
  const { t } = await getI18n();
  return {
    title: t("Login - Commently"),
    description: t("Sign in to manage Instagram comment-to-DM campaigns."),
  };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    checkEmail?: string;
    callbackUrl?: string;
    template?: string;
  }>;
}) {
  const { t, locale } = await getI18n();
  const session = await auth();
  if (session?.user?.id) {
    redirect("/dashboard");
  }

  const isDemoHost = await isPublicDemoHost();
  const params = await searchParams;
  const checkEmail = params.checkEmail === "1";
  const selectedTemplate = getCampaignTemplate(params.template);
  const templateCallbackUrl = selectedTemplate
    ? `/campaigns/new?template=${selectedTemplate.slug}`
    : null;
  const callbackUrl = params.callbackUrl ?? templateCallbackUrl ?? "/dashboard";

  async function sendMagicLink(formData: FormData) {
    "use server";
    await signIn(EMAIL_PROVIDER_ID, {
      email: String(formData.get("email") ?? ""),
      redirectTo: callbackUrl,
    });
  }

  return (
    // On desktop each half scrolls on its own, so the long showcase never pushes
    // the form below the fold.
    <div className="grid min-h-dvh lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      {/* Left: sign in */}
      <main className="flex flex-col px-6 py-8 sm:px-12 lg:overflow-y-auto lg:px-16">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
          <header className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="text-xl font-semibold tracking-tight text-foreground">
                Commently
              </span>
            </div>
            <LocaleToggle />
          </header>

          <div className="flex flex-1 flex-col justify-center py-12">
            {isDemoHost ? (
              <>
                <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                  {t("Sign-in is off on this demo")}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {t("This is the public demo: it doesn't create real accounts or send DMs.")}
                </p>
                <a
                  href={LLAMPUKAQ_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  {t("Visit LLampukaq")} <span aria-hidden="true">↗</span>
                </a>
              </>
            ) : checkEmail ? (
              <div>
                <span className="mb-6 flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent">
                  <MailCheck className="h-6 w-6" aria-hidden="true" />
                </span>
                <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                  {t("Check your email")}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {t("We sent you a secure sign-in link. Open it on this device to continue.")}
                </p>
              </div>
            ) : (
              <>
                <DemoNotice variant="panel" />

                {selectedTemplate && (
                  <div className="mb-6 rounded-lg border border-accent/20 bg-accent/10 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                      {t("Template selected")}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      {selectedTemplate.title}
                    </p>
                  </div>
                )}

                <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                  {selectedTemplate ? t("Almost there") : t("Welcome back")}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {selectedTemplate
                    ? t("Sign in to use the {name} template.", {
                        name: selectedTemplate.title,
                      })
                    : t("Sign in to manage your Instagram campaigns on Commently.")}
                </p>

                <form action={sendMagicLink} className="mt-8 space-y-5">
                  <div className="space-y-2">
                    <label
                      htmlFor="email"
                      className="block text-sm font-medium text-foreground"
                    >
                      {t("Work email")}
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder={t("example@companyname.com")}
                      className="w-full rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-zinc-400 transition-colors focus:border-accent/50 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    {t("Email me a magic link")}
                  </button>
                  <p className="text-center text-xs text-muted">
                    {t("No passwords: we send you a single-use link.")}
                  </p>
                </form>

                <div className="mt-8 rounded-lg border border-border bg-surface px-5 py-4">
                  <p className="text-sm text-muted">{t("Don't have a subscription?")}</p>
                  <a
                    href={MEMBERSHIP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline hover:underline-offset-4"
                  >
                    {t("Get your membership now to use Commently")}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </>
            )}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <p>{t("By continuing you accept the Terms and the Privacy Policy.")}</p>
            <a
              href={LLAMPUKAQ_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium transition-colors hover:text-foreground"
            >
              by LLampukaq <span aria-hidden="true">↗</span>
            </a>
          </footer>
        </div>
      </main>

      {/* Right: service showcase */}
      <aside className="relative hidden overflow-x-hidden bg-linear-to-br from-[#a800b7] via-[#8b0098] to-[#5b1696] text-white lg:flex lg:overflow-y-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-fuchsia-300/15 blur-3xl"
        />

        <div className="relative m-auto flex w-full max-w-2xl flex-col px-12 py-14 xl:px-16">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {t("Instagram comment-to-DM automation")}
          </span>

          <h2 className="mt-6 text-4xl font-semibold leading-[1.15] tracking-tight xl:text-[2.75rem]">
            <span className="block">{t("When someone comments")}</span>
            <span className="my-2 block">
              <KeywordRotator words={SHOWCASE_KEYWORDS[locale]} />
            </span>
            <span className="block">{t("send them the link by DM instantly")}</span>
          </h2>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85">
            {t(
              "Commently watches the comments on your posts and reels and, when it finds your keyword, sends that person a private message with your link. No manual work and no missed leads."
            )}
          </p>

          <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-white/70">
            {t("Works with")}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2.5">
            {TRIGGERS.map(({ label, icon: Icon }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-sm"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {t(label)}
              </li>
            ))}
          </ul>

          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {FEATURES.map(({ title, body, icon: Icon }) => (
              <li
                key={title}
                className="rounded-xl border border-white/15 bg-white/10 p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-4 font-medium">{t(title)}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-white/80">{t(body)}</p>
              </li>
            ))}
          </ul>

          <p className="mt-8 inline-flex items-center gap-2 text-sm text-white/80">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t("Official Instagram API. We never ask for your Instagram password.")}
          </p>
        </div>
      </aside>
    </div>
  );
}
