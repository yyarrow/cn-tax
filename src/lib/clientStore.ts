"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getCity } from "@/lib/tax";
import { TAX_YEAR } from "./taxYear";

/**
 * 极简外部状态容器：配合 React 19 useSyncExternalStore 实现纯 SSG + 无水合警告。
 * - getServerSnapshot：返回确定的示例快照（无随机 ID、无 localStorage、无实时日期）；
 * - getSnapshot：客户端首次读取时才懒加载 localStorage / 分享 hash；
 * - set：更新快照并通知所有订阅者。
 */
export interface ExternalBox<T> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (updater: T | ((prev: T) => T)) => void;
  /** 返回当前已加载的客户端状态（仅客户端事件回调中使用） */
  current: () => T;
}

export function createExternalBox<T>(serverSnapshot: T, initClient: () => T, onPersist?: (next: T) => void): ExternalBox<T> {
  let clientState: T | undefined;
  const listeners = new Set<() => void>();

  const ensureClient = (): T => {
    if (clientState === undefined) clientState = initClient();
    return clientState;
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return ensureClient();
    },
    getServerSnapshot() {
      return serverSnapshot;
    },
    set(updater) {
      const prev = ensureClient();
      const next = typeof updater === "function" ? (updater as (p: T) => T)(prev) : updater;
      if (Object.is(prev, next)) return;
      clientState = next;
      onPersist?.(next);
      listeners.forEach((l) => l());
    },
    current() {
      return ensureClient();
    },
  };
}

/** 清除 <head> 防闪屏脚本挂上的 data-restore 标记（水合提交后立刻显形） */
export function useClearRestore(): void {
  useEffect(() => {
    if (typeof document !== "undefined" && document.documentElement.dataset.restore) {
      delete document.documentElement.dataset.restore;
    }
  }, []);
}

export interface ClientToday {
  year: number;
  month: number;
  day: number;
  dateText: string;
}

const SERVER_TODAY: ClientToday = { year: TAX_YEAR, month: 12, day: 1, dateText: "" };
let cachedClientToday: ClientToday | undefined;

function getClientToday(): ClientToday {
  if (!cachedClientToday) {
    const d = new Date();
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    cachedClientToday = {
      year,
      month,
      day,
      dateText: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    };
  }
  return cachedClientToday;
}

const noopSubscribe = () => () => {};

/** SSR 安全的当前日期：服务端返回稳定默认值，客户端水合后返回真实日期 */
export function useClientToday(): ClientToday {
  return useSyncExternalStore(noopSubscribe, getClientToday, () => SERVER_TODAY);
}

/**
 * 客户端读取 URL 的 ?city=<id> 预填参数（绝不在服务端读 searchParams，保持页面纯 SSG）。
 * 读取后清掉该参数，避免刷新时反复触发。
 */
export function consumeCityQuery(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const url = new URL(window.location.href);
    const raw = url.searchParams.get("city");
    if (!raw) return null;
    const city = getCity(raw);
    if (city.id !== raw) return null;
    url.searchParams.delete("city");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    return city.id;
  } catch {
    return null;
  }
}
