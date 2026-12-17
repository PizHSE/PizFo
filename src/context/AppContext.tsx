import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { seedIfEmpty } from '../db/seed';
import { getSyncConfig, syncNow, type SyncResult } from '../db/syncEngine';
import type { Member, SupabaseSyncConfig } from '../types/models';

export type ThemeMode = 'dark' | 'light';

interface AppContextValue {
  ready: boolean;
  theme: ThemeMode;
  toggleTheme: () => void;
  activeStationId: string; // 'ALL' or station.id
  setActiveStationId: (stationId: string) => void;
  activeMember: Member | null;
  setActiveMemberId: (memberId: string) => void;
  canManageFleet: boolean;
  pinModalOpen: boolean;
  setPinModalOpen: (open: boolean) => void;
  isOnline: boolean;
  syncConfig: SupabaseSyncConfig;
  refreshSyncConfig: () => void;
  pendingOutboxCount: number;
  isSyncing: boolean;
  lastSyncResult: SyncResult | null;
  triggerSync: () => Promise<SyncResult>;
}

const THEME_STORAGE_KEY = 'pizfo_theme_v1';
const ACTIVE_MEMBER_KEY = 'pizfo_active_member_v1';
const ACTIVE_STATION_KEY = 'pizfo_active_station_v1';

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [activeStationId, setActiveStationIdState] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_STATION_KEY) || 'ALL';
  });
  const [activeMemberId, setActiveMemberIdState] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_MEMBER_KEY) || 'mem-01';
  });
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncConfig, setSyncConfig] = useState<SupabaseSyncConfig>(() => getSyncConfig());
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null);

  // Seed demo data on first launch
  useEffect(() => {
    let mounted = true;
    seedIfEmpty()
      .catch((err) => {
        console.error('Failed to seed PizFö database:', err);
      })
      .finally(() => {
        if (mounted) setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Apply dark/light mode to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Listen to browser online/offline events
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const members = useLiveQuery(() => db.members.orderBy('seniorityRank').toArray(), []) ?? [];
  const pendingOutboxCount = useLiveQuery(() => db.syncOutbox.count(), []) ?? 0;

  const activeMember =
    members.find((m) => m.id === activeMemberId) ??
    members.find((m) => m.role === 'ADMIN' || m.role === 'OFFICER') ??
    members[0] ??
    null;

  const setActiveMemberId = useCallback((memberId: string) => {
    setActiveMemberIdState(memberId);
    localStorage.setItem(ACTIVE_MEMBER_KEY, memberId);
  }, []);

  const setActiveStationId = useCallback((stationId: string) => {
    setActiveStationIdState(stationId);
    localStorage.setItem(ACTIVE_STATION_KEY, stationId);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshSyncConfig = useCallback(() => {
    setSyncConfig(getSyncConfig());
  }, []);

  const triggerSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await syncNow();
      setLastSyncResult(result);
      setSyncConfig(getSyncConfig());
      return result;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const canManageFleet =
    activeMember !== null &&
    (activeMember.role === 'ADMIN' ||
      activeMember.role === 'OFFICER' ||
      activeMember.qualifications.includes('OFFICER') ||
      activeMember.qualifications.includes('ADMIN'));

  return (
    <AppContext.Provider
      value={{
        ready,
        theme,
        toggleTheme,
        activeStationId,
        setActiveStationId,
        activeMember,
        setActiveMemberId,
        canManageFleet,
        pinModalOpen,
        setPinModalOpen,
        isOnline,
        syncConfig,
        refreshSyncConfig,
        pendingOutboxCount,
        isSyncing,
        lastSyncResult,
        triggerSync,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
