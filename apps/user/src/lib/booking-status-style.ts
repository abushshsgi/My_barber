import type { BookingItem } from "@/lib/mock-data";

export const bookingStatusStyles: Record<BookingItem["status"], string> = {
  pending: "bg-warning/15 text-warning-foreground dark:text-warning",
  accepted: "bg-foreground text-background",
  in_progress: "bg-success text-success-foreground",
  done: "border border-border bg-surface text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};
