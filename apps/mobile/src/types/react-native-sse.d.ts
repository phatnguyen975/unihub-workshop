declare module "react-native-sse" {
  export interface EventSourceEvent {
    readonly type: string;
    readonly data?: string | null;
    readonly message?: string;
    readonly xhrStatus?: number;
    readonly xhrState?: number;
    readonly lastEventId?: string | null;
  }

  export interface EventSourceOptions {
    readonly headers?: Record<string, string>;
    readonly method?: string;
    readonly body?: string;
    readonly pollingInterval?: number;
    readonly withCredentials?: boolean;
    readonly timeout?: number;
    readonly timeoutBeforeConnection?: number;
  }

  export default class EventSource<E extends string = string> {
    constructor(url: string, options?: EventSourceOptions);
    addEventListener(
      type: E | "open" | "message" | "error" | "close",
      listener: (event: EventSourceEvent) => void,
    ): void;
    removeEventListener(
      type: E | "open" | "message" | "error" | "close",
      listener: (event: EventSourceEvent) => void,
    ): void;
    removeAllEventListeners(): void;
    open(): void;
    close(): void;
  }
}
