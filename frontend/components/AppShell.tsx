"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { homeFor, ROLE_PAGES, useAuth } from "@/lib/auth";
import { LOCALE_LABEL, LOCALE_NAME, LOCALES, useI18n } from "@/lib/i18n";
import { IconCard, IconLog, IconLogout, IconNfc, IconOverview, IconPeople, IconScan } from "./icons";

const NAV = [
  { href: "/", key: "overview", Icon: IconOverview },
  { href: "/people", key: "people", Icon: IconPeople },
  { href: "/cards", key: "cards", Icon: IconCard },
  { href: "/log", key: "log", Icon: IconLog },
  { href: "/scanner", key: "scanner", Icon: IconScan },
] as const;

export function LanguageSwitch() {
  const { locale, setLocale, t } = useI18n();
  return (
    <div className="lang" role="group" aria-label={t.common.language}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          className={l === locale ? "on" : ""}
          aria-pressed={l === locale}
          title={LOCALE_NAME[l]}
          onClick={() => setLocale(l)}
        >
          {LOCALE_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

export function Brand({ href }: { href?: string }) {
  const inner = (
    <>
      <span className="brand-mark">
        <IconNfc size={18} />
      </span>
      <strong>NFC Pass</strong>
    </>
  );
  return href ? (
    <Link href={href} className="brand">
      {inner}
    </Link>
  ) : (
    <span className="brand">{inner}</span>
  );
}

/**
 * The console frame: one bar across the top (brand, sections, language, who's on shift)
 * and the page underneath. On a phone the sections move to a tab bar at the bottom.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { ready, user, signOut } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const onLogin = path === "/login";
  const allowed = user ? ROLE_PAGES[user.role] : [];
  const pageAllowed = allowed.includes(path);

  // Route guard. The API enforces the same rules; this just keeps people on pages they can use.
  useEffect(() => {
    if (!ready) return;
    if (!user && !onLogin) router.replace("/login");
    else if (user && (onLogin || !pageAllowed)) router.replace(homeFor(user.role));
  }, [ready, user, onLogin, pageAllowed, router]);

  if (onLogin) return <>{children}</>;
  if (!ready || !user || !pageAllowed) return <div className="boot" aria-busy="true" />;

  const nav = NAV.filter((n) => allowed.includes(n.href));
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="shell">
      <header className="topbar">
        <Brand href={homeFor(user.role)} />

        <nav className="top-nav">
          {nav.map(({ href, key, Icon }) => (
            <Link key={href} href={href} className={isActive(href) ? "active" : ""}>
              <Icon size={18} />
              {t.nav[key]}
            </Link>
          ))}
        </nav>

        <div className="top-right">
          <LanguageSwitch />
          <div className="whoami">
            <span className="whoami-avatar" aria-hidden>
              {user.name.trim()[0]?.toUpperCase()}
            </span>
            <span className="whoami-text">
              <strong>{user.name}</strong>
              <small>{t.roles[user.role]}</small>
            </span>
            <button type="button" className="whoami-out" onClick={signOut} title={t.auth.signOut} aria-label={t.auth.signOut}>
              <IconLogout size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Keyed by path so each page plays its short entrance when you switch to it. */}
      <main className="content" key={path}>
        {children}
      </main>

      <nav className="tabbar" style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}>
        {nav.map(({ href, key, Icon }) => (
          <Link key={href} href={href} className={isActive(href) ? "active" : ""}>
            <Icon size={22} />
            <span>{t.nav[key]}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
