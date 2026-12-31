import { apiClient } from "./api";

export interface KickCoinTier {
  minOrderRupees: number;
  maxOrderRupees: number | null;
  minCoins: number;
  maxCoins: number;
}

export interface KickCoinChances {
  lowPct: number;
  midPct: number;
  highPct: number;
  maxPct: number;
}

export interface KickCoinsSettingsData {
  enabled: boolean;
  launchedAt: string | null;
  tiers: KickCoinTier[];
  chances: KickCoinChances;
  redeemPercent: number;
  maxCoinsPerOrder: number;
  cardExpiryDays: number;
  coinExpiryDays: number;
  returnedCoinMinDays: number;
  thousandCoinLimitCount: number;
  thousandCoinWindowDays: number;
  thousandCoinFallbackCap: number;
  antiCheatWindowDays: number;
  returnWindowDays?: number;
}

export interface KickCoinsReportData {
  enabled: boolean;
  totalGivenCoins: number;
  totalGivenRupees: number;
  pendingCoins: number;
  pendingRupees: number;
  lockedCoins: number;
  lockedRupees: number;
  usableCoins: number;
  usableRupees: number;
  usedCoins: number;
  usedRupees: number;
  expiredCoins: number;
  expiredRupees: number;
  revokedCoins: number;
  revokedRupees: number;
  liabilityRupees: number;
  unscratchedCardsCount: number;
  expiredCardsCount: number;
}

export const AdminKickCoinsService = {
  async getSettings(): Promise<KickCoinsSettingsData> {
    const res = await apiClient.get<{ success: boolean; data: KickCoinsSettingsData }>(
      "/admin/kickcoins/settings",
    );
    return res.data.data;
  },

  async updateSettings(payload: Partial<KickCoinsSettingsData>): Promise<KickCoinsSettingsData> {
    const res = await apiClient.patch<{ success: boolean; data: KickCoinsSettingsData }>(
      "/admin/kickcoins/settings",
      payload,
    );
    return res.data.data;
  },

  async getCustomerKickCoins(customerId: string) {
    const res = await apiClient.get<{ success: boolean; data: any }>(
      `/admin/kickcoins/customers/${encodeURIComponent(customerId)}`,
    );
    return res.data.data;
  },

  async adjustCustomerCoins(customerId: string, coinsDelta: number, reason: string) {
    const res = await apiClient.post<{ success: boolean; message: string; data: any }>(
      `/admin/kickcoins/customers/${encodeURIComponent(customerId)}/adjust`,
      { coinsDelta, reason },
    );
    return res.data;
  },

  async getReport(): Promise<KickCoinsReportData> {
    const res = await apiClient.get<{ success: boolean; data: KickCoinsReportData }>(
      "/admin/kickcoins/report",
    );
    return res.data.data;
  },
};

