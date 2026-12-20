import type { ReactNode } from 'react';
import { useMaintenanceScheduler } from '@/hooks/useMaintenanceScheduler';

/** Mount inside SQLite + Prefs providers to drive sync/cleanup/backup. */
export function MaintenanceHost({ children }: { children: ReactNode }) {
  useMaintenanceScheduler(true);
  return <>{children}</>;
}
