"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { combineSeeds } from "@/lib/seed";

interface SeedState {
  /** 当前作画种子（baseSeed 与 revision 合成后） */
  seed: number;
  /** revision 计数 */
  revision: number;
  /** 触发「再生成一枚印」 */
  reseed: () => void;
}

const SeedContext = createContext<SeedState>({
  seed: 0,
  revision: 0,
  reseed: () => {},
});

const STORAGE_KEY = "living-seed-revision";

export function useSeed(): SeedState {
  return useContext(SeedContext);
}

/** seed 上下文：管理 revision；revision=0 与 SSR 首帧一致。 */
export function SeedProvider({
  baseSeed,
  children,
}: {
  baseSeed: number;
  children: ReactNode;
}) {
  const [revision, setRevision] = useState(0);

  // 恢复本会话内已「再生成」的 revision，使站点内跨页一致（纯视觉效果）。
  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(STORAGE_KEY));
      if (Number.isInteger(saved) && saved >= 0) setRevision(saved % 65536);
    } catch {
      /* 隐私模式等场景静默跳过 */
    }
  }, []);

  const seed = useMemo(() => combineSeeds(baseSeed, revision), [baseSeed, revision]);

  const reseed = () =>
    setRevision((r) => {
      const next = (r + 1) % 65536;
      try {
        sessionStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        /* 忽略 */
      }
      return next;
    });

  return (
    <SeedContext.Provider value={{ seed, revision, reseed }}>
      {children}
    </SeedContext.Provider>
  );
}