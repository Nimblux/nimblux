"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";

export interface ClientSessionUser {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  profileImage?: string | null;
  college?: string | null;
  isOrganizer?: boolean;
  isVerifiedOrganizer?: boolean;
  organizationName?: string | null;
  organizationLogo?: string | null;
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

  const refreshSession = useCallback(async (force = false) => {
    // Anonymous visitors have no hint cookie: skip /api/auth/me entirely so
    // public pageviews do not burn a function invocation each. The hint is
    // set at login (and backfilled by middleware for older sessions).
    const hasSessionHint =
      typeof document !== "undefined" &&
      document.cookie.split("; ").some((c) => c === "nimblux_has_session=1");
    if (!force && !hasSessionHint) {
      setUser(null);
      setBookmarkedIds(new Set());
      setSessionLoaded(true);
      return;
    }
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const nextUser = data?.user || null;
        setUser(nextUser);
        if (nextUser && Array.isArray(data.bookmarkedOpportunityIds)) {
          setBookmarkedIds(new Set(data.bookmarkedOpportunityIds));
        } else {
          setBookmarkedIds(new Set());
          if (!nextUser && typeof document !== "undefined") {
            // Stale hint (session expired): clear it so we stop fetching.
            document.cookie = "nimblux_has_session=; path=/; max-age=0; SameSite=Lax";
          }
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
      // Login/logout just happened: always re-check, hint or not.
      void refreshSession(true);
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
