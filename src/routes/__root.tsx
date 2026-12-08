import { QueryClient, QueryClientProvider, useSuspenseQuery } from "@tanstack/react-query";
import {
  Outlet,
  ClientOnly,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { siteQuery } from '@/lib/salon-queries';
import { supabase } from '@/integrations/supabase/client';
import { SiteProvider } from '@/imported/app/site-context';
import { plans } from '@/imported/lib/plans';
import { themeFor } from '@/imported/lib/themes';
import { isAlexandreBrand } from '@/imported/lib/brand';
import { demoThemeFromSearch, readDemoTheme, themeFromHost } from '@/imported/lib/demo-theme';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequestHost } from '@tanstack/react-start/server';
const requestHostTheme = createIsomorphicFn().server(() => { try { return themeFromHost(getRequestHost()); } catch { return null; } }).client(() => null);
import PrivacyNotice from '@/imported/app/privacy-notice';
import WhatsAppFloat from '@/imported/app/whatsapp-float';
import { Button } from '@/components/ui/button';
import { pwaIdentity } from '@/imported/lib/pwa-identity';
import { demoNames } from '@/imported/lib/demo-admin';
import { DemoAdminProvider } from '@/imported/app/admin/demo-state';
import { AuthLoading } from '@/imported/app/auth-screen';
import ProfileCompletionGate from '@/imported/app/profile-completion-gate';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </Button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  loader: async ({ context, location }) => {
    const demoTheme = demoThemeFromSearch(location.searchStr) ?? requestHostTheme();
    const site = await context.queryClient.ensureQueryData(siteQuery);
    return { demoTheme, installBrand: site.brand };
  },
  head: ({ loaderData }) => {
    const identity = pwaIdentity(loaderData?.installBrand || { name: 'Studio Exemplo', theme: 'barber' }, loaderData?.demoTheme);
    return ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { title: "Studio Exemplo | Agendamentos" },
      { name: "description", content: "Agendamento online, área do cliente e loja do estabelecimento." },
      { name: "author", content: "AgendaAÍ Pro" },
      { property: "og:title", content: "Studio Exemplo | Agendamentos" },
      { property: "og:description", content: "Agendamento online, área do cliente e loja do estabelecimento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: 'theme-color', content: identity.color },
      { name: 'apple-mobile-web-app-title', content: identity.name },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: identity.favicon, type: 'image/png' },
      { rel: 'apple-touch-icon', href: identity.icon },
      { rel: "manifest", href: identity.manifest },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Jost:wght@400;500;600&family=Manrope:wght@400;600;700&family=Space+Grotesk:wght@500;700&family=Fredoka:wght@500;600;700&family=Nunito:wght@400;600;700&family=DM+Sans:wght@400;500;700&display=swap" },
    ],
  }); },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content" />
        <HeadContent />
      </head>
      <body id="top">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <SiteLayout />
    </QueryClientProvider>
  );
}

function SiteLayout() {
  const { data } = useSuspenseQuery(siteQuery);
  const location = useRouterState({ select: state => state.location });
  const router = useRouter();
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    document.documentElement.dataset['salonReady'] = 'true';
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      if (event === 'SIGNED_OUT') queryClient.removeQueries({ predicate: query => query.queryKey[0] !== 'salon-site' });
      else void queryClient.invalidateQueries();
      void router.invalidate();
    });
    return () => subscription.subscription.unsubscribe();
  }, [queryClient, router]);
  const plan = data.plan === 'gestao' ? plans.gestao : data.plan === 'premium' ? plans.premium : plans.agenda;
  const [demoTheme, setDemoTheme] = useState<string | null>(Route.useLoaderData().demoTheme);
  useEffect(() => { setDemoTheme(readDemoTheme()); }, []);
  useEffect(() => {
    if (!demoTheme || themeFromHost(window.location.hostname) === demoTheme) return;
    const onClick = (e: MouseEvent) => { const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null; if (!a || a.origin !== window.location.origin || a.target === '_blank' || new URL(a.href).searchParams.has('tema')) return; const url = new URL(a.href); url.searchParams.set('tema', demoTheme); a.href = url.toString(); };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [demoTheme]);
  const brand = demoTheme ? { ...data.brand, name: demoNames[demoTheme], theme: demoTheme, yearsExperience: 0, logo: pwaIdentity(data.brand, demoTheme).icon, heroLogo: '', heroImage: '' } : data.brand;
  const theme = themeFor(brand);
  const alexandrePalette = !demoTheme && isAlexandreBrand(brand);
  useEffect(() => {
    document.documentElement.dataset['theme'] = theme;
    if (alexandrePalette) document.documentElement.dataset['salonPalette'] = 'alexandre';
    else delete document.documentElement.dataset['salonPalette'];
  }, [theme, alexandrePalette]);
  useEffect(() => {
    const identity = pwaIdentity(data.brand, demoTheme);
    document.querySelector('link[rel="manifest"]')?.setAttribute('href', identity.manifest);
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', identity.icon);
    document.querySelector('link[rel="icon"]')?.setAttribute('href', identity.favicon);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', identity.color);
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', identity.name);
  }, [data.brand, demoTheme]);
  const chatScreen = /^\/(cliente|admin\/chat)(\/|$)/.test(location.pathname);
  const privateEntry = /^\/(auth|cliente|admin)(\/|$)/.test(location.pathname)
    || (location.pathname === '/agendar' && new URLSearchParams(location.searchStr).get('source') === 'pwa');
  const pages = demoTheme ? <Outlet /> : <ClientOnly fallback={privateEntry ? <AuthLoading /> : <Outlet />}><ProfileCompletionGate><Outlet /></ProfileCompletionGate></ClientOnly>;
  return <SiteProvider brand={brand} modules={plan.modules} plan={data.plan} demoTheme={demoTheme}><div data-theme={theme} data-salon-palette={alexandrePalette ? 'alexandre' : undefined} className={demoTheme ? 'demo-shell' : undefined}>{demoTheme ? <DemoBanner /> : null}{demoTheme ? <DemoAdminProvider key={demoTheme} theme={demoTheme}>{pages}</DemoAdminProvider> : pages}{!chatScreen && <WhatsAppFloat />}<PrivacyNotice /></div></SiteProvider>;
}

function DemoBanner() {
  return (
    <div role="status" className="demo-banner">
      <strong>Ambiente de teste</strong>
      <span>Nada é salvo. Agendamentos e pedidos são fictícios.</span>
    </div>
  );
}
