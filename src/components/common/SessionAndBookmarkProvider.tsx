"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";

export interface ClientSessionUser {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  profileImage?: string | null;
  isOrganizer?: boolean;
  isVerifiedOrganizer?: boolean;
  organizationName?: string | null;
}

interface SessionContextValue {
  user: ClientSessionUser | null;
  sessionLoaded: boolean;
  bookmarkedIds: Set<string>;
  refreshSession: () => Promise<void>;
  setLocalBookmark: (opportunityId: string, saved: boolean) => void;
}

const SessionContext = createContext<SessionContextValue>({
  user: null,
  sessionLoaded: false,
  bookmarkedIds: new Set(),
  refreshSession: async () => {},
  setLocalBookmark: () => {},
});

export function SessionAndBookmarkProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientSessionUser | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const nextUser = data?.user || null;
        setUser(nextUser);
        if (nextUser) {
          fetch("/api/bookmarks?idsOnly=1", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((bData) => {
              if (bData && Array.isArray(bData.opportunityIds)) {
                setBookmarkedIds(new Set(bData.opportunityIds));
              }
            })
            .catch(() => {});
        } else {
          setBookmarkedIds(new Set());
        }
      } else {
        setUser(null);
        setBookmarkedIds(new Set());
      }
    } catch {
      setUser(null);
      setBookmarkedIds(new Set());
    } finally {
      setSessionLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
    const handler = () => {
      void refreshSession();
    };
    window.addEventListener("nimblux:auth-changed", handler);
    return () => window.removeEventListener("nimblux:auth-changed", handler);
  }, [refreshSession]);

  useEffect(() => {
    try {
      const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
        new Date()
      );
      const prevSeenDay = localStorage.getItem("nimblux_seen_day");
      const sentSession = sessionStorage.getItem("nimblux_returning_sent");
      if (prevSeenDay && prevSeenDay !== todayKey && !sentSession) {
        sessionStorage.setItem("nimblux_returning_sent", "1");
        trackEvent("returning_visit", { surface: "web" });
      }
      if (prevSeenDay !== todayKey) {
        localStorage.setItem("nimblux_seen_day", todayKey);
      }
    } catch {}
  }, []);

  const setLocalBookmark = useCallback((opportunityId: string, saved: boolean) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (saved) next.add(opportunityId);
      else next.delete(opportunityId);
      return next;
    });
  }, []);

  return (
    <SessionContext.Provider
      value={{
        user,
        sessionLoaded,
        bookmarkedIds,
        refreshSession,
        setLocalBookmark,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useClientSession() {
  return useContext(SessionContext);
}
