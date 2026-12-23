"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { getCity } from "@/lib/tax";
import type { Profile, SpecialDeductions } from "@/lib/tax";
import { consumeCityQuery, createExternalBox, useClearRestore } from "./clientStore";
import { SITE } from "./share";
import { defaultDeductions } from "./store";
import { TAX_YEAR, activeTaxYear } from "./taxYear";

const SALARY_KEY = "cn-tax-salary-v1";
/** 首页计算器的输入（src/lib/store.ts 的 KEY），只读取用于预填 */
const PROFILE_KEY = "cn-tax-profile-v1";
const HASH_KEY = "w";

/** 工作段 id 固定，结果里用它取 socials */
export const SALARY_SEGMENT_ID = "salary";

/** net: 由税前算到手；infer: 由到手反推五险一金 */
export type SalaryMode = "net" | "infer";

export interface SalaryInput {
  mode: SalaryMode;
  cityId: string;
  /** 税前月薪 */
  monthlySalary: number;
  /** 看哪个月的到手，1–12 */
  month: number;
  /** 公积金个人比例，0–0.2 */
  housingRate: number;
  /** 今年在本公司从哪个月开始，1–12 */
  startMonth: number;
  /** 反推模式：当月税后到手 */
  netAmount?: number;
  /** 反推模式：工资条上当月个税（可选，填了就直接相减） */
  netTax?: number;
}

/** 今年进行到第几个月（1–12） */
export function currentMonth(): number {
  return new Date().getMonth() + 1;
}

function clampMonth(m: unknown, fallback = 1): number {
  const n = Math.round(Number(m));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(12, Math.max(1, n));
}

function optionalAmount(v: unknown): number | undefined {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return n;
}

function normalize(raw: Partial<SalaryInput>, fallbackMonth = 12): SalaryInput {
  const city = getCity(typeof raw.cityId === "string" ? raw.cityId : "");
  const startMonth = clampMonth(raw.startMonth, 1);
  const rate = Number(raw.housingRate);
  return {
    mode: raw.mode === "infer" ? "infer" : "net",
    cityId: city.id,
    monthlySalary: Math.max(0, Number(raw.monthlySalary) || 0),
    startMonth,
    month: Math.max(startMonth, clampMonth(raw.month, fallbackMonth)),
    housingRate: Number.isFinite(rate) && rate >= 0 && rate <= 0.2 ? rate : city.housingRateDefault,
    netAmount: optionalAmount(raw.netAmount),
    netTax: optionalAmount(raw.netTax),
  };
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

/** 默认输入：城市 / 月薪 / 公积金比例沿用首页第一段，没有就用北京 25000 */
function defaultInput(p: Profile | null, month: number): SalaryInput {
  const seg = p?.segments?.find((s) => s.monthlySalary > 0) ?? p?.segments?.[0];
  const cityId = p?.cityId || "beijing";
  return normalize(
    {
      mode: "net",
      cityId,
      monthlySalary: seg && seg.monthlySalary > 0 ? seg.monthlySalary : 25000,
      month,
      startMonth: 1,
      housingRate: seg?.social?.housingRate ?? getCity(cityId).housingRateDefault,
    },
    month,
  );
}

/** 把输入压进 /social-insurance 的 hash（不经过服务器） */
export function buildSalaryShareUrl(input: SalaryInput): string {
  const payload = compressToEncodedURIComponent(JSON.stringify(input));
  const origin = typeof window !== "undefined" ? window.location.origin : SITE;
  return `${origin}/social-insurance?utm_source=share#${HASH_KEY}=${payload}`;
}

/** 从 hash 里解出分享的输入；成功后清掉 hash，避免刷新时反复覆盖本地数据 */
export function consumeSharedSalary(): SalaryInput | null {
  if (typeof window === "undefined") return null;
  const m = window.location.hash.match(new RegExp(`[#&]${HASH_KEY}=([^&]+)`));
  if (!m) return null;
  try {
    const json = decompressFromEncodedURIComponent(m[1]);
    if (!json) return null;
    const raw = JSON.parse(json) as Partial<SalaryInput>;
    if (!raw || typeof raw !== "object" || typeof raw.monthlySalary !== "number") return null;
    const url = new URL(window.location.href);
    url.hash = "";
    window.history.replaceState(null, "", url.toString());
    return normalize(raw, currentMonth());
  } catch {
    return null;
  }
}

/** 用一份输入拼出单段 Profile，交给 computeAll */
export function salaryProfile(input: SalaryInput, year: number, deductions: SpecialDeductions): Profile {
  const infer = input.mode === "infer" && (input.netAmount ?? 0) > 0;
  return {
    year,
    cityId: input.cityId,
    segments: [
      {
        id: SALARY_SEGMENT_ID,
        name: "当前公司",
        startMonth: input.startMonth,
        endMonth: 12,
        monthlySalary: input.monthlySalary,
        social: infer ? { mode: "infer", housingRate: input.housingRate } : { mode: "auto", housingRate: input.housingRate },
        netSample: infer ? { month: input.month, amount: input.netAmount!, tax: input.netTax } : undefined,
      },
    ],
    deductions,
    bonusMode: "auto",
    equity: { taxMode: "combined", events: [] },
  };
}

interface SalaryState {
  input: SalaryInput;
  year: number;
  deductions: SpecialDeductions;
  fromShare: boolean;
}

const SERVER_SALARY_STATE: SalaryState = {
  input: defaultInput(null, 6),
  year: TAX_YEAR,
  deductions: defaultDeductions(),
  fromShare: false,
};

function loadClientSalary(): SalaryState {
  const p = readProfile();
  const year = p?.year && p.year > 2000 ? p.year : activeTaxYear();
  const deductions: SpecialDeductions = { ...defaultDeductions(), ...(p?.deductions ?? {}) };
  const shared = consumeSharedSalary();
  if (shared) return { input: shared, year, deductions, fromShare: true };
  const queryCity = consumeCityQuery();
  if (queryCity) {
    const base = defaultInput(p, currentMonth());
    return {
      input: normalize({ ...base, cityId: queryCity, housingRate: getCity(queryCity).housingRateDefault }, currentMonth()),
      year,
      deductions,
      fromShare: false,
    };
  }
  try {
    const raw = localStorage.getItem(SALARY_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SalaryInput>;
      if (saved && typeof saved === "object" && typeof saved.monthlySalary === "number") {
        return { input: normalize(saved, currentMonth()), year, deductions, fromShare: false };
      }
    }
  } catch {
    /* ignore */
  }
  return { input: defaultInput(p, currentMonth()), year, deductions, fromShare: false };
}

const salaryBox = createExternalBox<SalaryState>(SERVER_SALARY_STATE, loadClientSalary, (next) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SALARY_KEY, JSON.stringify(next.input));
  } catch {
    /* ignore */
  }
});

/** 纯 SSG 安全 */
export function useSalary() {
  useClearRestore();
  const state = useSyncExternalStore(salaryBox.subscribe, salaryBox.getSnapshot, salaryBox.getServerSnapshot);

  const patch = useCallback((p: Partial<SalaryInput>) => {
    salaryBox.set((prev) => {
      const next = { ...prev.input, ...p };
      if (p.cityId && p.cityId !== prev.input.cityId && p.housingRate === undefined) {
        next.housingRate = getCity(p.cityId).housingRateDefault;
      }
      return { ...prev, input: normalize(next, prev.input.month) };
    });
  }, []);

  const reset = useCallback(() => {
    salaryBox.set((prev) => ({ ...prev, input: defaultInput(readProfile(), currentMonth()), fromShare: false }));
  }, []);

  return useMemo(
    () => ({ input: state.input, patch, reset, year: state.year, deductions: state.deductions, fromShare: state.fromShare }),
    [state, patch, reset],
  );
}
