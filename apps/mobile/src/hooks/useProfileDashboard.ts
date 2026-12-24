import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  fetchNotifications,
  type ApiNotification,
} from "../api/user";
import {
  fetchProfileDashboard,
  fetchProfileDashboardFallback,
  type ProfileDashboard,
} from "../api/dashboard";
import { onPaymeActivated } from "../lib/payme-session";

let profileDashboardCache: ProfileDashboard | null = null;

export type ProfileDashboardState = {
  dashboard: ProfileDashboard | null;
  notifications: ApiNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => void;
};

export function useProfileDashboard(): ProfileDashboardState {
  const [dashboard, setDashboard] = useState<ProfileDashboard | null>(profileDashboardCache);
  const [notifications, setNotifications] = useState<ApiNotification[]>([]);
  const [loading, setLoading] = useState(!profileDashboardCache);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const dashboardRef = useRef(profileDashboardCache);
  dashboardRef.current = dashboard;

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => onPaymeActivated(() => refresh()), [refresh]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const hadCache = dashboardRef.current !== null;
      if (!hadCache) setLoading(true);
      setError(null);

      void (async () => {
        try {
          let payload: ProfileDashboard;
          try {
            payload = await fetchProfileDashboard();
          } catch {
            payload = await fetchProfileDashboardFallback();
          }
          if (cancelled) return;
          profileDashboardCache = payload;
          setDashboard(payload);
          const notes = await fetchNotifications().catch(() => [] as ApiNotification[]);
          if (cancelled) return;
          setNotifications(notes);
        } catch (err) {
          if (cancelled) return;
          if (!dashboardRef.current) {
            setDashboard(null);
            setNotifications([]);
          }
          setError(err instanceof Error ? err.message : "Profil yuklanmadi");
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [tick]),
  );

  const unreadCount = notifications.filter((n) => !(n.is_read ?? n.read)).length;

  return {
    dashboard,
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
  };
}
