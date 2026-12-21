"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** 仅在无本地存档、且未修改输入前显示轻量「示例」标签；服务端不渲染（避免爬虫抓取）。 */
export function ExampleBadge({
  storageKeys,
  enabled = true,
  label = "示例数据",
}: {
  storageKeys: string[];
  enabled?: boolean;
  label?: string;
}) {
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

  useEffect(() => {
    if (!isFreshClient || dismissed) return;
    const dismiss = () => setDismissed(true);
    document.addEventListener("input", dismiss, { once: true });
    document.addEventListener("change", dismiss, { once: true });
    return () => {
      document.removeEventListener("input", dismiss);
      document.removeEventListener("change", dismiss);
    };
  }, [isFreshClient, dismissed]);

  if (!isFreshClient || dismissed || !enabled) return null;
  return (
    <span className="inline-flex items-center rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-text">
      {label}
    </span>
  );
}

/** 兼容旧引用：保留导出但不再占满整行 */
export function ExampleHint({ storageKeys, enabled = true }: { storageKeys: string[]; enabled?: boolean; text?: string }) {
  return <ExampleBadge storageKeys={storageKeys} enabled={enabled} />;
}
