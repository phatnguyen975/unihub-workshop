import type { RegistrationSummary, WalletTab, WalletTotals } from "./wallet";

export interface TabState {
  items: RegistrationSummary[];
  nextCursor: string | null;
  loaded: boolean;
}

export const EMPTY_TAB: TabState = {
  items: [],
  nextCursor: null,
  loaded: false,
};

export interface WalletViewSnapshot {
  activeTab: WalletTab;
  tabs: Record<WalletTab, TabState>;
  totals: WalletTotals;
}

export const walletViewCache = new Map<string, WalletViewSnapshot>();

export function clearWalletViewCache(studentId?: string) {
  if (studentId) {
    walletViewCache.delete(studentId);
  } else {
    walletViewCache.clear();
  }
}
