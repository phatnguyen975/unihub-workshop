import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { isRecord } from "@/shared/lib/typeGuards";
import {
  startAuthenticatedSseStream,
  type SseStreamState,
} from "@/shared/transport/sse";
import type {
  MarkAllReadResult,
  MarkNotificationReadResult,
} from "../model/notification";
import type {
  NotificationResult,
  NotificationService,
} from "../services/notificationContract";

export interface NotificationReadSyncEvent {
  id: string | null;
  all: boolean;
  unreadCount: number;
  readAt: string | null;
  seq: number;
}

export interface NotificationsContextValue {
  unreadCount: number;
  setUnreadCount: (count: number) => void;
  streamState: SseStreamState;
  lastReadEvent: NotificationReadSyncEvent | null;
  newEventSeq: number;
  refreshUnreadCount: () => Promise<void>;
  markAsRead: (
    id: string,
  ) => Promise<NotificationResult<MarkNotificationReadResult> | null>;
  markAllAsRead: () => Promise<NotificationResult<MarkAllReadResult> | null>;
  service: NotificationService | null;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
);

function parseSseFrame(
  rawFrame: string,
): { event: string | null; data: Record<string, unknown> | null } {
  let event: string | null = null;
  const dataLines: string[] = [];

  for (const line of rawFrame.split(/\r?\n/)) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return { event, data: null };
  try {
    const parsed: unknown = JSON.parse(dataLines.join("\n"));
    return { event, data: isRecord(parsed) ? parsed : null };
  } catch {
    return { event, data: null };
  }
}

export interface NotificationsProviderProps extends PropsWithChildren {
  service: NotificationService | null;
  enabled: boolean;
  apiBaseUrl?: string;
  getAccessToken?: () => string | null;
  refreshAccessToken?: () => Promise<boolean>;
}

export function NotificationsProvider({
  children,
  service,
  enabled,
  apiBaseUrl,
  getAccessToken,
  refreshAccessToken,
}: NotificationsProviderProps) {
  const [unreadCount, setUnreadCountState] = useState(0);
  const [streamState, setStreamState] = useState<SseStreamState>("manual");
  const [lastReadEvent, setLastReadEvent] =
    useState<NotificationReadSyncEvent | null>(null);
  const [newEventSeq, setNewEventSeq] = useState(0);
  const seqRef = useRef(0);

  const setUnreadCount = useCallback((count: number) => {
    setUnreadCountState(Math.max(0, Number.isFinite(count) ? Math.floor(count) : 0));
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    if (!enabled || !service) return;
    const result = await service.getUnreadCount();
    if (result.kind === "ok") {
      setUnreadCount(result.data);
    }
  }, [enabled, service, setUnreadCount]);

  useEffect(() => {
    if (!enabled || !service) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      const result = await service.getUnreadCount(controller.signal);
      if (!controller.signal.aborted && result.kind === "ok") {
        setUnreadCount(result.data);
      }
    })();
    return () => controller.abort();
  }, [enabled, service, setUnreadCount]);

  useEffect(() => {
    if (!enabled || !apiBaseUrl || !getAccessToken) return;
    const controller = new AbortController();

    startAuthenticatedSseStream(
      {
        apiBaseUrl,
        getAccessToken,
        refreshAccessToken,
      },
      {
        onStateChange: (next) => {
          if (!controller.signal.aborted) setStreamState(next);
        },
        onFrame: (rawFrame) => {
          if (controller.signal.aborted) return;
          const { event, data } = parseSseFrame(rawFrame);
          const type =
            event ?? (typeof data?.type === "string" ? data.type : null);
          const payload = isRecord(data?.payload) ? data.payload : data;

          if (type === "notification.read" && payload) {
            const nextUnread =
              typeof payload.unreadCount === "number"
                ? payload.unreadCount
                : 0;
            const id = typeof payload.id === "string" ? payload.id : null;
            const all = payload.all === true;
            const readAt =
              typeof payload.readAt === "string" ? payload.readAt : null;
            seqRef.current += 1;
            setUnreadCount(nextUnread);
            setLastReadEvent({
              id,
              all,
              unreadCount: nextUnread,
              readAt,
              seq: seqRef.current,
            });
          } else if (type === "notification.new") {
            setNewEventSeq((n) => n + 1);
            void refreshUnreadCount();
          }
        },
      },
      controller.signal,
    );

    return () => controller.abort();
  }, [apiBaseUrl, enabled, getAccessToken, refreshAccessToken, refreshUnreadCount, setUnreadCount]);

  const markAsRead = useCallback(
    async (id: string) => {
      if (!service) return null;
      const result = await service.markAsRead(id);
      if (result.kind === "ok") {
        seqRef.current += 1;
        setUnreadCount(result.data.unreadCount);
        setLastReadEvent({
          id: result.data.notification.id,
          all: false,
          unreadCount: result.data.unreadCount,
          readAt: result.data.notification.readAt ?? null,
          seq: seqRef.current,
        });
      }
      return result;
    },
    [service, setUnreadCount],
  );

  const markAllAsRead = useCallback(async () => {
    if (!service) return null;
    const result = await service.markAllAsRead();
    if (result.kind === "ok") {
      seqRef.current += 1;
      setUnreadCount(result.data.unreadCount);
      setLastReadEvent({
        id: null,
        all: true,
        unreadCount: result.data.unreadCount,
        readAt: null,
        seq: seqRef.current,
      });
    }
    return result;
  }, [service, setUnreadCount]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      unreadCount: enabled ? unreadCount : 0,
      setUnreadCount,
      streamState: enabled ? streamState : "manual",
      lastReadEvent: enabled ? lastReadEvent : null,
      newEventSeq: enabled ? newEventSeq : 0,
      refreshUnreadCount,
      markAsRead,
      markAllAsRead,
      service: enabled ? service : null,
    }),
    [
      enabled,
      unreadCount,
      setUnreadCount,
      streamState,
      lastReadEvent,
      newEventSeq,
      refreshUnreadCount,
      markAsRead,
      markAllAsRead,
      service,
    ],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

const FALLBACK_CONTEXT: NotificationsContextValue = {
  unreadCount: 0,
  setUnreadCount: () => {},
  streamState: "manual",
  lastReadEvent: null,
  newEventSeq: 0,
  refreshUnreadCount: async () => {},
  markAsRead: async () => null,
  markAllAsRead: async () => null,
  service: null,
};

export function useNotifications(): NotificationsContextValue {
  return useContext(NotificationsContext) ?? FALLBACK_CONTEXT;
}
