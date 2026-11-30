import { lazy, Suspense, useEffect, type CSSProperties } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ClientOnly } from "@/components/ClientOnly";
import { DemoEnvironmentBanner } from "@/components/DemoEnvironmentBanner";
import { DesktopAppHeader } from "@/components/desktop/shell/DesktopShellParts";
import { MobileDockNav } from "@/components/mobile/MobileDockNav";
import { SiteFooter } from "@/components/SiteFooter";
import { useIsLgUp } from "@/hooks/use-mobile";

const ScrollToTopIndicator = lazy(() =>
  import("@/components/ui/ScrollToTopIndicator").then((m) => ({
    default: m.ScrollToTopIndicator,
  })),
);
import { PaymeReturnCatcher } from "@/components/subscriptions/PaymeCheckoutStatus";
import { useAppShell } from "@/hooks/use-app-shell";
import { useLayoutRouteFlags } from "@/hooks/use-layout-route-flags";
import { useMorphAppearance } from "@/hooks/use-morph-appearance";
import { MORPH_FONT_SCALE } from "@/lib/morph-appearance";
import { useNavBadges } from "@/hooks/use-nav-badges";
import {
  DESKTOP_BAZAAR_INSET,
  DESKTOP_HOME_INSET,
  DESKTOP_SHELL_INSET,
} from "@/lib/desktop-bazaar-layout";
import { shouldShowMobileDock } from "@/lib/layout-routes";
import { MOBILE_CONTENT_PADDING_CLASS, getMobileContentPaddingClass } from "@/lib/layout-constants";
import { shouldShowScrollToTop } from "@/lib/scroll-to-top";
import { cn } from "@/lib/utils";

const MOBILE_VIEWPORT_LOCK_EXACT = new Set(["/map", "/ai-style"]);
const MOBILE_VIEWPORT_LOCK_PREFIXES = ["/stories/", "/ai-style/care/ingredient"];

function shouldLockMobileViewport(pathname: string): boolean {
  if (MOBILE_VIEWPORT_LOCK_EXACT.has(pathname)) return true;
  return MOBILE_VIEWPORT_LOCK_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix),
  );
}

/** Eski route'lardan qolgan `overflow: hidden` ni tozalash (map/AI chiqqanda scroll qotib qolmasin). */
function useReleaseStuckDocumentScroll(pathname: string) {
  useEffect(() => {
    const releaseIfNeeded = () => {
      const isLgUp = window.matchMedia("(min-width: 1024px)").matches;
      const shouldLock = shouldLockMobileViewport(pathname) && !isLgUp;
      if (!shouldLock) {
        document.documentElement.style.removeProperty("overflow");
        document.body.style.removeProperty("overflow");
        document.documentElement.style.removeProperty("touch-action");
        document.body.style.removeProperty("touch-action");
        document.documentElement.style.removeProperty("overscroll-behavior");
        document.body.style.removeProperty("overscroll-behavior");
      }
    };
    releaseIfNeeded();
    // Router o'tishidan keyin bfcache/late layout uchun qayta tekshiruv.
    const t = window.setTimeout(releaseIfNeeded, 0);
    const mql = window.matchMedia("(min-width: 1024px)");
    mql.addEventListener("change", releaseIfNeeded);
    return () => {
      window.clearTimeout(t);
      mql.removeEventListener("change", releaseIfNeeded);
    };
  }, [pathname]);
}

export function UserLayout({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { shell } = useAppShell();
  const { appearance } = useMorphAppearance();
  const { chatUnread, notificationsUnread } = useNavBadges();
  const flags = useLayoutRouteFlags(pathname);
  const showMobileDock = shouldShowMobileDock(pathname);
  const isAuth = pathname === "/auth";
  const showScrollTop = shouldShowScrollToTop(pathname);
  const isLgUp = useIsLgUp();

  useReleaseStuckDocumentScroll(pathname);

  useEffect(() => {
    if (!flags.isMorphType) return;
    void import("@fontsource-variable/jost");
  }, [flags.isMorphType]);

  if (isAuth) {
    return (
      <div
        className="min-h-screen bg-background text-foreground"
        data-morph-theme={appearance.theme}
      >
        {children}
      </div>
    );
  }

  const scrollTop =
    showScrollTop && isLgUp ? (
      <ClientOnly>
        <Suspense fallback={null}>
          <ScrollToTopIndicator />
        </Suspense>
      </ClientOnly>
    ) : null;

  const footerInset = flags.bazaarInset
    ? flags.isHome
      ? DESKTOP_HOME_INSET
      : DESKTOP_BAZAAR_INSET
    : undefined;

  return (
    <div
      className={cn(
        "min-h-screen min-w-0 overflow-x-clip bg-background text-foreground",
        flags.isMorphType && "morph-ai-type",
        !flags.isMorphType && shell === "morph" && "morph-shell-mobile",
      )}
      data-morph-theme={appearance.theme}
      style={
        {
          ["--morph-font-scale"]: String(MORPH_FONT_SCALE[appearance.fontSize]),
        } as CSSProperties
      }
    >
      <ClientOnly>
        <DemoEnvironmentBanner />
        <PaymeReturnCatcher />
      </ClientOnly>
      {!flags.isHairAdvisorFlow ? (
        <div className="hidden lg:block">
          <DesktopAppHeader
            chatUnread={chatUnread}
            notificationsUnread={notificationsUnread}
            headerInsetClassName={DESKTOP_SHELL_INSET}
          />
        </div>
      ) : null}

      <main
        data-guide-target="page.main"
        className={cn(
          "flex min-h-screen min-w-0 flex-col overflow-x-clip",
          flags.isFullBleed && "lg:min-h-0 lg:flex-1",
        )}
      >
        <div
          className={cn(
            "mobile-neo neo-page texture-grid mx-auto flex w-full min-w-0 flex-1 flex-col overflow-x-clip",
            showMobileDock ||
              pathname === "/onboarding" ||
              flags.isHairAdvisorFlow ||
              flags.isWidePublic
              ? "max-w-none"
              : "max-w-md",
            pathname === "/onboarding" && "lg:pt-3",
            flags.isMap &&
              "shell-below-banner fixed inset-x-0 top-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-10 max-w-none flex-none overflow-hidden overscroll-none lg:static lg:inset-auto lg:z-auto lg:h-[calc(100dvh-5.25rem)] lg:max-w-none lg:overflow-hidden",
            (flags.isAiStyle || flags.isHairAdvisorFlow) &&
              cn(
                "shell-below-banner fixed inset-x-0 top-0 z-10 overflow-hidden overscroll-none lg:static lg:z-auto lg:overflow-hidden",
                flags.isHairAdvisorFlow
                  ? "bottom-0 h-[100dvh] max-h-[100dvh] lg:h-[100dvh] lg:max-h-[100dvh]"
                  : cn(
                      "lg:h-[calc(100dvh-5.25rem)] lg:max-h-[calc(100dvh-5.25rem)]",
                      showMobileDock
                        ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] h-auto max-h-none"
                        : "h-[100dvh] max-h-[100dvh]",
                    ),
              ),
            flags.isFullBleed &&
              !flags.isViewportLocked &&
              (flags.isAiStyleSection && showMobileDock ? MOBILE_CONTENT_PADDING_CLASS : "pb-0"),
            !flags.isFullBleed && getMobileContentPaddingClass(pathname),
            !flags.isFullBleed && "lg:pb-12",
            flags.isHome
              ? "lg:pt-3"
              : flags.isAiStyle
                ? "lg:pt-2"
                : flags.isHairAdvisorFlow
                  ? "lg:pt-0"
                  : "lg:pt-6",
            !flags.isFullBleed && !flags.bazaarInset && !flags.isMobileFlush && DESKTOP_SHELL_INSET,
            flags.isMobileFlush && !flags.isHairAdvisorFlow && "px-0 lg:px-10",
            flags.isHairAdvisorFlow && "p-0",
            flags.bazaarInset && "lg:px-0",
            flags.isFullBleed && "lg:mx-0 lg:max-w-none",
          )}
        >
          {flags.isFullBleed ? (
            <div
              className={cn(
                (flags.isMap || flags.isAiStyle || flags.isHairAdvisorFlow) &&
                  "flex min-h-0 flex-1 flex-col overflow-hidden",
              )}
            >
              {children}
            </div>
          ) : (
            children
          )}
          {flags.showFooter ? (
            <SiteFooter
              insetClassName={footerInset}
              className={cn(
                "hidden lg:block",
                flags.isHome
                  ? "mt-24 border-t border-border/50 pt-14 lg:mt-36 lg:pt-20"
                  : flags.isSalonPage
                    ? "mt-20 border-t border-border/50 pt-12 lg:mt-28 lg:pt-16"
                    : "mt-14 border-t border-border/40 pt-10 lg:mt-24 lg:pt-14",
              )}
            />
          ) : null}
        </div>
      </main>

      <div className="lg:hidden">
        {showMobileDock ? <MobileDockNav unreadCount={chatUnread} /> : null}
      </div>

      {scrollTop}
    </div>
  );
}
