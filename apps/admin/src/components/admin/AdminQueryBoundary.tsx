import type { ReactNode } from "react";
import { CardSkeleton } from "@/components/admin/Skeletons";
import { EmptyState } from "@/components/admin/EmptyState";
import { Button } from "@/components/ui/button";

export function AdminQueryBoundary({
  isLoading,
  isError,
  error,
  isEmpty,
  emptyTitle,
  emptyDescription,
  onRetry,
  skeleton,
  children,
}: {
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry?: () => void;
  skeleton?: ReactNode;
  children: ReactNode;
}) {
  if (isLoading) {
    return <>{skeleton ?? <CardSkeleton className="h-56" />}</>;
  }
  if (isError) {
    const message = error instanceof Error ? error.message : "Ma'lumot yuklanmadi";
    return (
      <EmptyState
        title="Xatolik"
        description={message}
        action={
          onRetry ? (
            <Button size="sm" variant="outline" onClick={onRetry}>
              Qayta urinish
            </Button>
          ) : undefined
        }
      />
    );
  }
  if (isEmpty) {
    return (
      <EmptyState title={emptyTitle ?? "Ma'lumot yo'q"} description={emptyDescription} />
    );
  }
  return <>{children}</>;
}