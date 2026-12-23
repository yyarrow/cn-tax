"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { EquityEvent, EquityPlan, Profile, Segment, SpecialDeductions } from "@/lib/tax";
import { getCity } from "@/lib/tax";
import { consumeCityQuery, createExternalBox, useClearRestore } from "./clientStore";
import { uid } from "./format";
import { consumeSharedProfile } from "./share";
import { SETTLEMENT_YEAR, TAX_YEAR, activeTaxYear, settlementYearFor } from "./taxYear";

const KEY = "cn-tax-profile-v1";

export function defaultDeductions(): SpecialDeductions {
  return {
    children: 0,
    continuingEducation: "none",
    housing: "none",
    rentTier: 1,
    elderly: "none",
    elderlySharedAmount: 1500,
    infants: 0,
    seriousIllnessPaid: 0,
    personalPension: 0,
    otherAnnual: 0,
  };
}

export function newSegment(over: Partial<Segment> = {}): Segment {
  return {
    id: uid(),
    name: "",
    startMonth: 1,
    endMonth: 12,
    monthlySalary: 20000,
    social: { mode: "auto" },
    ...over,
  };
}

export function newEvent(over: Partial<EquityEvent> = {}): EquityEvent {
  return { id: uid(), name: "", amount: 100000, month: 12, ...over };
}

/** 兼容旧版本（grants + companyType）的本地数据 */
function migrateEquity(raw: unknown): EquityPlan {
  const base: EquityPlan = { taxMode: "combined", events: [] };
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  if (Array.isArray(r.events) && typeof r.taxMode === "string") return { ...base, ...(r as unknown as EquityPlan) };
  const grants = Array.isArray(r.grants) ? (r.grants as Record<string, number | string>[]) : [];
  return {
    taxMode: r.companyType === "unlisted" ? "unlisted" : "listed",
    events: grants.map((g) => ({
      id: String(g.id ?? uid()),
      name: String(g.name ?? ""),
      amount: Math.max(0, (Number(g.fairValue) - (g.kind === "rsu" ? 0 : Number(g.strikePrice))) * Number(g.quantity)) || 0,
      month: Number(g.month) || 12,
    })),
  };
}

function deterministicProfile(year: number): Profile {
  return {
    year,
    cityId: "beijing",
    segments: [
      {
        id: "seg-default",
        name: "当前公司",
        startMonth: 1,
        endMonth: 12,
        monthlySalary: 20000,
        social: { mode: "auto" },
      },
    ],
    deductions: defaultDeductions(),
    bonusMode: "auto",
    equity: { taxMode: "combined", events: [] },
  };
}

export function defaultProfile(year = activeTaxYear()): Profile {
  return {
    year,
    cityId: "beijing",
    segments: [newSegment({ name: "当前公司" })],
    deductions: defaultDeductions(),
    bonusMode: "auto",
    equity: { taxMode: "combined", events: [] },
  };
}

function normalize(p: Profile): Profile {
  return { ...deterministicProfile(p.year || activeTaxYear()), ...p, deductions: { ...defaultDeductions(), ...p.deductions }, equity: migrateEquity(p.equity) };
}

function loadStored(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Profile;
    if (!p || !Array.isArray(p.segments)) return null;
    return normalize(p);
  } catch {
    return null;
  }
}

interface ProfileState {
  profile: Profile;
  preview: boolean;
}

const SERVER_STATE: ProfileState = { profile: deterministicProfile(TAX_YEAR), preview: false };
const SERVER_SETTLEMENT_STATE: ProfileState = { profile: deterministicProfile(SETTLEMENT_YEAR), preview: false };

function persistProfile(next: ProfileState) {
  if (next.preview || typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.profile));
  } catch {
    /* ignore */
  }
}

function initClientProfile(): ProfileState {
  if (typeof window !== "undefined") {
    const shared = consumeSharedProfile();
    if (shared) return { profile: normalize(shared), preview: true };
  }
  const stored = loadStored();
  const queryCity = consumeCityQuery();
  const isSettlementPath = typeof window !== "undefined" && window.location.pathname.startsWith("/settlement");
  const baseYear = isSettlementPath ? settlementYearFor() : activeTaxYear();
  if (queryCity) {
    const city = getCity(queryCity);
    const base = stored ?? deterministicProfile(baseYear);
    return {
      profile: { ...base, cityId: city.id, deductions: { ...base.deductions, rentTier: city.rentTier } },
      // 老用户已有存档时用预览态，不覆盖原数据；新用户直接用该城市起算
      preview: !!stored,
    };
  }
  if (stored) return { profile: stored, preview: false };
  return { profile: deterministicProfile(baseYear), preview: false };
}

const profileBox = createExternalBox<ProfileState>(SERVER_STATE, initClientProfile, persistProfile);

/** 仅在客户端挂载后为 true（服务端渲染时为 false） */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

/** 首页与汇算页共用的 Profile 状态（纯 SSG 安全，无需等待 useHydrated） */
export function useProfile(opts?: { settlement?: boolean }) {
  const isSettlement = !!opts?.settlement;
  useClearRestore();

  const state = useSyncExternalStore(
    profileBox.subscribe,
    profileBox.getSnapshot,
    () => (isSettlement ? SERVER_SETTLEMENT_STATE : SERVER_STATE),
  );
  const { profile, preview } = state;
  const ready = true;

  const fallbackYear = useCallback(() => (isSettlement ? settlementYearFor() : activeTaxYear()), [isSettlement]);

  const setProfile = useCallback((updater: Profile | ((prev: Profile) => Profile)) => {
    profileBox.set((s) => ({
      ...s,
      profile: typeof updater === "function" ? updater(s.profile) : updater,
    }));
  }, []);

  /** 把预览中的数据保存为自己的存档 */
  const keepPreview = useCallback(() => {
    profileBox.set((s) => ({ ...s, preview: false }));
  }, []);

  /** 放弃预览，换回本地存档 */
  const discardPreview = useCallback(() => {
    profileBox.set({ profile: loadStored() ?? defaultProfile(fallbackYear()), preview: false });
  }, [fallbackYear]);

  const patch = useCallback((p: Partial<Profile>) => setProfile((prev) => ({ ...prev, ...p })), [setProfile]);
  const patchSegment = useCallback(
    (id: string, p: Partial<Segment>) =>
      setProfile((prev) => ({ ...prev, segments: prev.segments.map((s) => (s.id === id ? { ...s, ...p } : s)) })),
    [setProfile],
  );
  const removeSegment = useCallback(
    (id: string) => setProfile((prev) => ({ ...prev, segments: prev.segments.filter((s) => s.id !== id) })),
    [setProfile],
  );
  const addSegment = useCallback(
    () =>
      setProfile((prev) => {
        const last = prev.segments[prev.segments.length - 1];
        const start = last ? Math.min(12, last.endMonth + 1) : 1;
        return { ...prev, segments: [...prev.segments, newSegment({ startMonth: start, endMonth: 12, monthlySalary: last?.monthlySalary ?? 20000 })] };
      }),
    [setProfile],
  );
  /** 用户主动换城市：房租扣除档位跟着新城市走（不在加载时调用，不覆盖已存数据） */
  const setCity = useCallback(
    (cityId: string) =>
      setProfile((prev) => ({ ...prev, cityId, deductions: { ...prev.deductions, rentTier: getCity(cityId).rentTier } })),
    [setProfile],
  );
  const patchDeductions = useCallback(
    (p: Partial<SpecialDeductions>) => setProfile((prev) => ({ ...prev, deductions: { ...prev.deductions, ...p } })),
    [setProfile],
  );
  const reset = useCallback(() => {
    const next = defaultProfile(fallbackYear());
    profileBox.set({ profile: next, preview: false });
  }, [fallbackYear]);

  return useMemo(
    () => ({ profile, ready, preview, keepPreview, discardPreview, patch, setCity, patchSegment, removeSegment, addSegment, patchDeductions, reset, setProfile }),
    [profile, ready, preview, keepPreview, discardPreview, patch, setCity, patchSegment, removeSegment, addSegment, patchDeductions, reset, setProfile],
  );
}

/** 当前年份进行到第几个月（用于区分实际/预测）；可传入 SSR 安全的 today */
export function currentMonthFor(year: number, today?: { year: number; month: number }): number {
  const y = today ? today.year : new Date().getFullYear();
  const m = today ? today.month : new Date().getMonth() + 1;
  if (year < y) return 12;
  if (year > y) return 0;
  return m;
}
