import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useNotificationsServices } from "./NotificationsProvider";

export interface UseNotificationsUnreadCountOptions {
  readonly ownerUserId: string | null;
  readonly isOnline: boolean;
}

export interface UseNotificationsUnreadCountResult {
  readonly unreadCount: number;
  readonly setUnreadCount: (next: number) => void;
  readonly refresh: () => Promise<void>;
}

export function useNotificationsUnreadCount({
  ownerUserId,
  isOnline,
}: UseNotificationsUnreadCountOptions): UseNotificationsUnreadCountResult {
  const {
    notificationsService,
    notificationsLocalStore,
    notificationsStreamService,
  } = useNotificationsServices();
  const [unreadCount, setUnreadCountState] = useState(0);
  const inFlightRef = useRef(false);
  const queuedRef = useRef(false);
  const hasOpenedOnceRef = useRef(false);
  const wasDisconnectedRef = useRef(false);

  const setUnreadCount = useCallback((next: number) => {
    setUnreadCountState(Math.max(0, next));
  }, []);

  const refresh = useCallback(async () => {
    if (!ownerUserId || !isOnline) {
      return;
    }
    if (inFlightRef.current) {
      queuedRef.current = true;
      return;
    }
    inFlightRef.current = true;
    try {
      do {
        queuedRef.current = false;
        const result = await notificationsService.getUnreadCount();
        setUnreadCountState(result.unreadCount);
        await notificationsLocalStore.saveUnreadCount(
          ownerUserId,
          result.unreadCount,
          new Date().toISOString(),
        );
      } while (queuedRef.current);
    } catch {
      // Keep last known badge count on transient errors
    } finally {
      inFlightRef.current = false;
    }
  }, [isOnline, notificationsLocalStore, notificationsService, ownerUserId]);

  useEffect(() => {
    if (!ownerUserId) {
      return;
    }
    let active = true;
    void notificationsLocalStore.getUnreadCount(ownerUserId).then((cached) => {
      if (active) {
        setUnreadCountState(cached);
      }
    });
    if (isOnline) {
      void Promise.resolve().then(() => {
        if (active) {
          return refresh();
        }
        return undefined;
      });
    }
    return () => {
      active = false;
    };
  }, [isOnline, notificationsLocalStore, ownerUserId, refresh]);

  useEffect(() => {
    if (!ownerUserId || !isOnline) {
      return;
    }
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refresh();
      }
    });
    return () => {
      sub.remove();
    };
  }, [isOnline, ownerUserId, refresh]);

  useEffect(() => {
    if (!ownerUserId || !isOnline) {
      hasOpenedOnceRef.current = false;
      wasDisconnectedRef.current = false;
      return;
    }
    return notificationsStreamService.subscribe({
      onNotificationNew: () => {
        void refresh();
      },
      onNotificationRead: (event) => {
        setUnreadCountState(event.unreadCount);
        void notificationsLocalStore.saveUnreadCount(
          ownerUserId,
          event.unreadCount,
          event.readAt,
        );
      },
      onConnectionStateChange: (state) => {
        if (state === "connected") {
          if (wasDisconnectedRef.current) {
            wasDisconnectedRef.current = false;
            void refresh();
          }
          hasOpenedOnceRef.current = true;
        } else if (
          hasOpenedOnceRef.current &&
          (state === "reconnecting" || state === "error")
        ) {
          wasDisconnectedRef.current = true;
        }
      },
    });
  }, [
    isOnline,
    notificationsLocalStore,
    notificationsStreamService,
    ownerUserId,
    refresh,
  ]);

  return {
    unreadCount: ownerUserId ? unreadCount : 0,
    setUnreadCount,
    refresh,
  };
}
