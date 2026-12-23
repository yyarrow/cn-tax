"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { getCity } from "@/lib/tax";
import type { Profile, SpecialDeductions } from "@/lib/tax";
import { consumeCityQuery, createExternalBox, useClearRestore } from "./clientStore";
import { SITE } from "./share";
import { defaultDeductions } from "./store";
import { TAX_YEAR, activeTaxYear } from "./taxYear";

/** /bonus 页的输入：只关心「月薪 + 年终奖」两个数 */
export interface BonusInput {
  cityId: string;
  monthlySalary: number;
  bonus: number;
  /** 公积金个人比例（0–0.2，留空用城市常见值） */
  housingRate?: number;
  /** 今年在本公司的工资月数 1–12 */
  paidMonths: number;
}

const BONUS_KEY = "cn-tax-bonus-v1";
/** 首页计算器的输入（src/lib/store.ts 的 KEY），只读取用于预填 */
const PROFILE_KEY = "cn-tax-profile-v1";
const HASH_KEY = "b";
/** 首次打开时的示例年终奖 */
export const EXAMPLE_BONUS = 50000;

export function newBonusInput(over: Partial<BonusInput> = {}): BonusInput {
  return { cityId: "beijing", monthlySalary: 25000, bonus: 0, paidMonths: 12, ...over };
}

function normalize(b: Partial<BonusInput>): BonusInput {
  const rate = Number(b.housingRate);
  return newBonusInput({
    cityId: typeof b.cityId === "string" && b.cityId ? b.cityId : "beijing",
    monthlySalary: Math.max(0, Number(b.monthlySalary) || 0),
    bonus: Math.max(0, Number(b.bonus) || 0),
    housingRate: Number.isFinite(rate) && rate >= 0 ? Math.min(0.2, rate) : undefined,
    paidMonths: Math.min(12, Math.max(1, Math.round(Number(b.paidMonths) || 12))),
  });
}

function readProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Profile;
    if (!p || !Array.isArray(p.segments)) return null;
    return p;
  } catch {
    return null;
  }
}

/** 默认输入：用首页已填的城市 / 月薪 / 年终奖预填 */
function defaultInput(p: Profile | null): BonusInput {
  const seg = p?.segments?.find((s) => s.monthlySalary > 0) ?? p?.segments?.[0];
  return newBonusInput({
    cityId: p?.cityId || "beijing",
    monthlySalary: seg && seg.monthlySalary > 0 ? seg.monthlySalary : 25000,
    bonus: seg?.bonus && seg.bonus > 0 ? seg.bonus : p ? 0 : EXAMPLE_BONUS,
  });
}

/** 年终奖测算：把输入压进 /bonus 的 hash（数据不经过服务器） */
export function buildBonusShareUrl(b: BonusInput): string {
  const payload = compressToEncodedURIComponent(JSON.stringify(b));
  const origin = typeof window !== "undefined" ? window.location.origin : SITE;
  return `${origin}/bonus?utm_source=share#${HASH_KEY}=${payload}`;
}

/** 从 hash 里解出分享的输入；成功后清掉 hash，避免刷新时反复覆盖本地数据 */
export function consumeSharedBonus(): BonusInput | null {
  if (typeof window === "undefined") return null;
  const m = window.location.hash.match(new RegExp(`[#&]${HASH_KEY}=([^&]+)`));
  if (!m) return null;
  try {
    const json = decompressFromEncodedURIComponent(m[1]);
    if (!json) return null;
    const raw = JSON.parse(json) as Partial<BonusInput>;
    if (!raw || typeof raw !== "object" || typeof raw.monthlySalary !== "number") return null;
    const url = new URL(window.location.href);
    url.hash = "";
    window.history.replaceState(null, "", url.toString());
    return normalize(raw);
  } catch {
    return null;
  }
}

/** 一段工作 + 12 月发年终奖，交给引擎算全年（同 offerToProfile 的思路） */
export function bonusToProfile(b: BonusInput, year: number, deductions: SpecialDeductions): Profile {
  const city = getCity(b.cityId);
  const months = Math.min(12, Math.max(1, Math.round(b.paidMonths)));
  return {
    year,
    cityId: city.id,
    segments: [
      {
        id: "bonus-seg",
        name: "当前公司",
        startMonth: 13 - months,
        endMonth: 12,
        monthlySalary: Math.max(0, b.monthlySalary),
        bonus: b.bonus > 0 ? b.bonus : undefined,
        bonusMonth: b.bonus > 0 ? 12 : undefined,
        social: { mode: "auto", housingRate: b.housingRate },
      },
    ],
    deductions,
    bonusMode: "auto",
    equity: { taxMode: "combined", events: [] },
  };
}

interface BonusState {
  input: BonusInput;
  year: number;
  deductions: SpecialDeductions;
  fromShare: boolean;
}

const SERVER_BONUS_STATE: BonusState = {
  input: defaultInput(null),
  year: TAX_YEAR,
  deductions: defaultDeductions(),
  fromShare: false,
};

function loadClientBonus(): BonusState {
  const p = readProfile();
  const year = p?.year && p.year > 2000 ? p.year : activeTaxYear();
  const deductions: SpecialDeductions = { ...defaultDeductions(), ...(p?.deductions ?? {}) };
  const shared = consumeSharedBonus();
  if (shared) return { input: shared, year, deductions, fromShare: true };
  const queryCity = consumeCityQuery();
  if (queryCity) {
    const base = defaultInput(p);
    return {
      input: normalize({ ...base, cityId: queryCity, housingRate: undefined }),
      year,
      deductions,
      fromShare: false,
    };
  }
  try {
    const raw = localStorage.getItem(BONUS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BonusInput>;
      if (parsed && typeof parsed === "object" && typeof parsed.monthlySalary === "number") {
        return { input: normalize(parsed), year, deductions, fromShare: false };
      }
    }
  } catch {
    /* ignore */
  }
  return { input: defaultInput(p), year, deductions, fromShare: false };
}

const bonusBox = createExternalBox<BonusState>(SERVER_BONUS_STATE, loadClientBonus, (next) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BONUS_KEY, JSON.stringify(next.input));
  } catch {
    /* ignore */
  }
});

/** 兼容导出：本次打开是否由分享链接预填 */
export function wasBonusLoadedFromShare(): boolean {
  return typeof window !== "undefined" ? bonusBox.current().fromShare : false;
}

/** 纯 SSG 安全，可直接在水合前调用 */
export function useBonusInput() {
  useClearRestore();
  const state = useSyncExternalStore(bonusBox.subscribe, bonusBox.getSnapshot, bonusBox.getServerSnapshot);
  const patch = useCallback((p: Partial<BonusInput>) => {
    bonusBox.set((prev) => ({ ...prev, input: { ...prev.input, ...p } }));
  }, []);
  return useMemo(
    () => ({ input: state.input, patch, year: state.year, deductions: state.deductions, fromShare: state.fromShare }),
    [state, patch],
  );
}
