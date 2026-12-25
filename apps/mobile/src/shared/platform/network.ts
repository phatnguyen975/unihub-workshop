import { useEffect, useState } from "react";
import * as Network from "expo-network";

export interface ConnectivitySnapshot {
  readonly isConnected: boolean;
  readonly isInternetReachable: boolean | null;
}

export function isOnlineSnapshot(snapshot: ConnectivitySnapshot): boolean {
  return snapshot.isConnected && snapshot.isInternetReachable !== false;
}

export async function getConnectivitySnapshot(): Promise<ConnectivitySnapshot> {
  const state = await Network.getNetworkStateAsync();
  return {
    isConnected: Boolean(state.isConnected),
    isInternetReachable:
      state.isInternetReachable === undefined
        ? null
        : state.isInternetReachable,
  };
}

export function subscribeToConnectivity(
  listener: (snapshot: ConnectivitySnapshot) => void,
): () => void {
  const subscription = Network.addNetworkStateListener((state) => {
    listener({
      isConnected: Boolean(state.isConnected),
      isInternetReachable:
        state.isInternetReachable === undefined
          ? null
          : state.isInternetReachable,
    });
  });

  return () => {
    subscription.remove();
  };
}

export interface NetworkStatus {
  readonly isOnline: boolean;
  readonly isLoaded: boolean;
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>({
    isOnline: true,
    isLoaded: false,
  });

  useEffect(() => {
    let active = true;
    void getConnectivitySnapshot()
      .then((snapshot) => {
        if (!active) {
          return;
        }
        setStatus({ isOnline: isOnlineSnapshot(snapshot), isLoaded: true });
      })
      .catch(() => {
        if (active) {
          setStatus({ isOnline: true, isLoaded: true });
        }
      });

    const unsubscribe = subscribeToConnectivity((snapshot) => {
      if (!active) {
        return;
      }
      setStatus({ isOnline: isOnlineSnapshot(snapshot), isLoaded: true });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return status;
}
