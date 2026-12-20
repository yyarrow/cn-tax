"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** 仅在没有存档或分享数据的首次打开提示；服务端不渲染（避免爬虫抓取提示语），开始修改后收起。 */
export function ExampleHint({ storageKeys, enabled = true, text = "当前为示例数据。请修改收入、城市和扣除项目，再查看你的测算结果。" }: { storageKeys: string[]; enabled?: boolean; text?: string }) {
  const isFreshClient = useSyncExternalStore(
    noopSubscribe,
    () => {
      if (!enabled) return false;
      try {
        return storageKeys.every((key) => !localStorage.getItem(key));
      } catch {
        return true;
      }
    },
    () => false,
  );
  const [dismissed, setDismissed] = useState(false);
  const [gone, setGone] = useState(false);
  const visible = isFreshClient && !dismissed;
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current?.parentElement;
    if (!container) return;
    const dismiss = () => setDismissed(true);
    container.addEventListener("input", dismiss);
    container.addEventListener("change", dismiss);
    return () => {
      container.removeEventListener("input", dismiss);
      container.removeEventListener("change", dismiss);
    };
  }, [isFreshClient]);

  if (!isFreshClient || gone || !enabled) return null;
  return (
    <div
      ref={ref}
      className="collapse-grid"
      data-collapsed={!visible}
      onTransitionEnd={(e) => {
        if (!visible && e.target === e.currentTarget && e.propertyName === "grid-template-rows") setGone(true);
      }}
    >
      <div>
        <p role="note" className="mb-5 rounded-xl border border-accent/20 bg-accent/5 px-4 py-2.5 text-sm leading-relaxed text-accent-text">
          {text}
        </p>
      </div>
    </div>
  );
}
