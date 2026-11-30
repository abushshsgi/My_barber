import { Outlet, Link, createRootRouteWithContext } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { DeployRecovery } from "@/components/DeployRecovery";
import { DemoEnvironmentBanner } from "@/components/DemoEnvironmentBanner";
import { BarberSessionGuard } from "@/components/barber/BarberSessionGuard";
import { PwaInstallHint } from "@/components/PwaInstallHint";
import { BarberGuidesBridge } from "@/components/BarberGuidesBridge";
import { RouteGuideAutostart } from "@/components/guides/RouteGuideAutostart";

interface RouterContext {
  queryClient: QueryClient;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-heading text-7xl font-semibold text-foreground">404</h1>
        <h2 className="mt-4 font-heading text-xl font-medium text-foreground">Sahifa topilmadi</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Siz qidirayotgan sahifa mavjud emas yoki o'chirilgan.
        </p>
        <div className="mt-6">
          <Link
            to="/barber"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Barber paneliga
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <BarberSessionGuard>
        <BarberGuidesBridge>
          <RouteGuideAutostart />
          <div data-guide-target="page.main">
            <DemoEnvironmentBanner />
            <DeployRecovery />
            <PwaInstallHint />
            <Outlet />
          </div>
        </BarberGuidesBridge>
        <Toaster position="top-right" richColors closeButton />
      </BarberSessionGuard>
    </QueryClientProvider>
  );
}
