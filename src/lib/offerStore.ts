"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { cleanBenefits } from "@/lib/tax";
import type { OfferInput, Profile, SpecialDeductions } from "@/lib/tax";
import { createExternalBox, useClearRestore } from "./clientStore";
import { uid } from "./format";
import { consumeSharedOffers } from "./share";
import { defaultDeductions } from "./store";
import { TAX_YEAR, activeTaxYear } from "./taxYear";

const OFFERS_KEY = "cn-tax-offers-v1";
/** 首页计算器的输入（src/lib/store.ts 的 KEY），只读取用于预填 */
const PROFILE_KEY = "cn-tax-profile-v1";

export const MAX_OFFERS = 3;
const LETTERS = ["A", "B", "C"];

/** 第 i 份 offer 的显示名（没填就用 Offer A/B/C） */
export function offerLabel(o: { name: string }, i: number): string {
  return o.name.trim() || `Offer ${LETTERS[i] ?? i + 1}`;
}

export function newOffer(over: Partial<OfferInput> = {}): OfferInput {
  return {
    id: uid(),
    name: "",
    cityId: "beijing",
    monthlySalary: 25000,
    bonus: 0,
    signOn: 0,
    equityPerYear: 0,
    ...over,
  };
}

/** 福利字段：旧数据 / 旧链接没有就是 0（不写进对象，保持分享链接短）；坏数据夹回合法范围 */
function normalizeBenefits(o: Partial<OfferInput>): Partial<OfferInput> {
  const b = cleanBenefits(o);
  const out: Partial<OfferInput> = {};
  if (b.suppRate > 0) out.supplementaryHousingRate = b.suppRate;
  if (b.annuityEmployerRate > 0) out.annuityEmployerRate = b.annuityEmployerRate;
  if (b.annuityPersonalRate > 0) out.annuityPersonalRate = b.annuityPersonalRate;
  if (b.cashAllowance > 0) out.cashAllowance = b.cashAllowance;
  if (b.nonCashBenefit > 0) out.nonCashBenefit = b.nonCashBenefit;
  return out;
}

function normalize(o: Partial<OfferInput>, i: number): OfferInput {
  const rest = { ...o };
  delete rest.supplementaryHousingRate;
  delete rest.annuityEmployerRate;
  delete rest.annuityPersonalRate;
  delete rest.cashAllowance;
  delete rest.nonCashBenefit;
  if (typeof rest.housingRate !== "number" || !Number.isFinite(rest.housingRate)) delete rest.housingRate;
  else rest.housingRate = Math.min(0.2, Math.max(0, rest.housingRate));
  return newOffer({
    ...rest,
    ...normalizeBenefits(o),
    id: o.id || `offer-${LETTERS[i] ?? i + 1}`,
    name: typeof o.name === "string" ? o.name : `Offer ${LETTERS[i] ?? i + 1}`,
    monthlySalary: Math.max(0, Number(o.monthlySalary) || 0),
    bonus: Math.max(0, Number(o.bonus) || 0),
    signOn: Math.max(0, Number(o.signOn) || 0),
    equityPerYear: Math.max(0, Number(o.equityPerYear) || 0),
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

function defaultOffers(p: Profile | null): OfferInput[] {
  const seg = p?.segments?.find((s) => s.monthlySalary > 0) ?? p?.segments?.[0];
  const a: OfferInput = {
    id: "offer-a",
    name: seg?.name?.trim() ? "现公司" : "Offer A",
    cityId: p?.cityId || "beijing",
    monthlySalary: seg && seg.monthlySalary > 0 ? seg.monthlySalary : 25000,
    bonus: seg?.bonus && seg.bonus > 0 ? seg.bonus : p ? 0 : 50000,
    signOn: 0,
    equityPerYear: 0,
  };
  const b: OfferInput = {
    id: "offer-b",
    name: "Offer B",
    cityId: a.cityId,
    monthlySalary: Math.round((a.monthlySalary * 1.2) / 500) * 500,
    bonus: 0,
    signOn: 0,
    equityPerYear: 0,
  };
  return [a, b];
}

interface OfferState {
  offers: OfferInput[];
  year: number;
  deductions: SpecialDeductions;
  fromShare: boolean;
}

const SERVER_OFFER_STATE: OfferState = {
  offers: defaultOffers(null),
  year: TAX_YEAR,
  deductions: defaultDeductions(),
  fromShare: false,
};

function loadClientOffers(): OfferState {
  const p = readProfile();
  const year = p?.year && p.year > 2000 ? p.year : activeTaxYear();
  const deductions: SpecialDeductions = { ...defaultDeductions(), ...(p?.deductions ?? {}) };
  const shared = consumeSharedOffers();
  if (shared) return { offers: shared.slice(0, MAX_OFFERS).map(normalize), year, deductions, fromShare: true };
  try {
    const raw = localStorage.getItem(OFFERS_KEY);
    if (raw) {
      const list = JSON.parse(raw) as OfferInput[];
      if (Array.isArray(list) && list.length > 0 && list.every((o) => o && typeof o.monthlySalary === "number")) {
        return { offers: list.slice(0, MAX_OFFERS).map(normalize), year, deductions, fromShare: false };
      }
    }
  } catch {
    /* ignore */
  }
  return { offers: defaultOffers(p), year, deductions, fromShare: false };
}

const offerBox = createExternalBox<OfferState>(SERVER_OFFER_STATE, loadClientOffers, (next) => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OFFERS_KEY, JSON.stringify(next.offers));
  } catch {
    /* ignore */
  }
});

/** 兼容导出：本次打开是否由分享链接预填 */
export function wasLoadedFromShare(): boolean {
  return typeof window !== "undefined" ? offerBox.current().fromShare : false;
}

/** 纯 SSG 安全 */
export function useOffers() {
  useClearRestore();
  const state = useSyncExternalStore(offerBox.subscribe, offerBox.getSnapshot, offerBox.getServerSnapshot);

  const setOffers = useCallback((updater: OfferInput[] | ((prev: OfferInput[]) => OfferInput[])) => {
    offerBox.set((prev) => ({
      ...prev,
      offers: typeof updater === "function" ? updater(prev.offers) : updater,
    }));
  }, []);

  const patchOffer = useCallback(
    (id: string, partial: Partial<OfferInput>) => setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, ...partial } : o))),
    [setOffers],
  );
  const addOffer = useCallback(
    () =>
      setOffers((prev) => {
        if (prev.length >= MAX_OFFERS) return prev;
        const last = prev[prev.length - 1];
        return [...prev, newOffer({ ...last, id: uid(), name: `Offer ${LETTERS[prev.length] ?? prev.length + 1}` })];
      }),
    [setOffers],
  );
  const removeOffer = useCallback((id: string) => setOffers((prev) => (prev.length <= 2 ? prev : prev.filter((o) => o.id !== id))), [setOffers]);
  const reset = useCallback(() => {
    offerBox.set((prev) => ({ ...prev, offers: defaultOffers(readProfile()), fromShare: false }));
  }, []);

  return useMemo(
    () => ({ offers: state.offers, setOffers, patchOffer, addOffer, removeOffer, reset, year: state.year, deductions: state.deductions, fromShare: state.fromShare }),
    [state, setOffers, patchOffer, addOffer, removeOffer, reset],
  );
}
