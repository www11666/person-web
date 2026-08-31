"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export interface LightboxPhoto {
  src: string;
  alt: string;
}

interface PhotoLightboxProps {
  photos: LightboxPhoto[];
  /** 初始展示索引 */
  startIndex: number;
  /** 打开时被点卡片的屏幕矩形（FLIP 起点）；为 null 时走淡入显影 */
  originRect: DOMRect | null;
  /** 关闭收回时读取当前索引卡片的矩形；卡片不可见返回 null（退化为淡出） */
  resolveOrigin: (index: number) => DOMRect | null;
  /** 灯箱内切换照片时同步环廊转到对应卡片，关闭时才能原位收回 */
  onNavigate?: (index: number) => void;
  onClose: () => void;
}

/** FLIP 进出场时长（ms）——与环廊换片的 820ms 同一量级的镜头节奏 */
const FLIP_MS = 680;
const SCRIM_MS = 520;
const ENTER_MS = 640;
const LEAVE_MS = 560;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
/** 暗房墨色（双主题一致：暗房永远是暗的）；近不透——腔体里不许看见站点渗底 */
const INK = "15 14 18";
const INK_OPACITY = 0.975;

/** 图注译码字符池：块状几何字符，单色显影噪点（无霓虹） */
const DECODE_GLYPHS = "▚▞▖▗▘▝░▒▓/\\|·:+-";

/**
 * 图注译码：换片时新图注自噪点中逐字锁定（左→右，标点保持原位）。
 * 仅视觉层使用（调用处 aria-hidden），读屏走 sr-only 原文。
 */
function useDecode(text: string, enabled: boolean) {
  const [out, setOut] = useState(text);
  useEffect(() => {
    if (!enabled) {
      setOut(text);
      return;
    }
    let raf = 0;
    let start = 0;
    let live = true;
    const DURATION = 460;
    const tick = (ts: number) => {
      if (!live) return;
      if (!start) start = ts;
      const p = Math.min((ts - start) / DURATION, 1);
      const settled = Math.floor(p * text.length);
      let s = text.slice(0, settled);
      for (let i = settled; i < text.length; i++) {
        const ch = text[i];
        s +=
          ch === " " || ch === "," || ch === "、" || ch === "。" || ch === ";"
            ? ch
            : DECODE_GLYPHS[(Math.random() * DECODE_GLYPHS.length) | 0];
      }
      setOut(s);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      live = false;
      cancelAnimationFrame(raf);
    };
  }, [text, enabled]);
  return out;
}

/** 译码文本（纯视觉）：挂载点即挂载时才跑 rAF，避免灯箱顶层钩序变动 */
function DecodeText({ text, enabled }: { text: string; enabled: boolean }) {
  const out = useDecode(text, enabled);
  return <>{out}</>;
}

/** 双 rAF：确保初始样式已提交后再开过渡（FLIP 的倒放起步） */
function raf2(fn: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

/**
 * PhotoLightbox — 暗房灯箱。
 * 点开影像环廊的照片后进入「暗房显影」：墨色显影浮起，照片从被点卡片
 * 原位抽出放大（FLIP 共享元素），途中由虚转实如相纸显影；前后切换是
 * 「拉焦点」——旧片虚化暗退、新片自景深中拉清晰，与环廊同一镜头语言。
 * 关闭时照片收回卡片原位。Esc / 方向键 / 滚轮 / 拖拽 / 刻度线均可导航。
 */
export function PhotoLightbox({
  photos,
  startIndex,
  originRect,
  resolveOrigin,
  onNavigate,
  onClose,
}: PhotoLightboxProps) {
  const len = photos.length;
  const [display, setDisplay] = useState(startIndex);
  const [imgReady, setImgReady] = useState(false);
  const [flipStageReady, setFlipStageReady] = useState(false);
  const [leaving, setLeaving] = useState<{
    index: number;
    dir: 1 | -1;
    from: number;
  } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  // 定格终态验证钩子：?pt-instant=1 跳过全部过渡直达终态（headless 截图用，
  // 与全站 pt-instant 约定同源；rAF 饿帧环境下只有直设终态才可截）
  const [instant] = useState(
    () =>
      typeof document !== "undefined" &&
      new URLSearchParams(window.location.search).has("pt-instant")
  );

  const displayRef = useRef(display);
  const phaseRef = useRef<"enter" | "idle" | "exit">("enter");
  const originRectRef = useRef(originRect);
  const pendingEnterRef = useRef<{ dir: 1 | -1 } | null>(null);
  const prevFrameRectRef = useRef<DOMRect | null>(null);
  const leavingRef = useRef(leaving);
  const dragRef = useRef<{
    id: number;
    startX: number;
    moved: boolean;
  } | null>(null);
  const wheelAtRef = useRef(0);
  const flipStartedRef = useRef(false);

  // —— 指针视差：帧内层随光标微倾 + 眩光游移（阻尼 rAF；拖拽/入场/退场时不出手）——
  const tiltRef = useRef<HTMLDivElement>(null);
  const tiltTarget = useRef({ x: 0, y: 0 });
  const tiltNow = useRef({ x: 0, y: 0 });
  const tiltRaf = useRef<number | null>(null);

  const stepTilt = useCallback(() => {
    tiltRaf.current = null;
    const now = tiltNow.current;
    const target = tiltTarget.current;
    now.x += (target.x - now.x) * 0.085;
    now.y += (target.y - now.y) * 0.085;
    const el = tiltRef.current;
    if (el) {
      el.style.transform = `rotateX(${now.x.toFixed(3)}deg) rotateY(${now.y.toFixed(3)}deg)`;
    }
    if (
      Math.abs(target.x - now.x) > 0.004 ||
      Math.abs(target.y - now.y) > 0.004
    ) {
      tiltRaf.current = requestAnimationFrame(stepTilt);
    }
  }, []);

  const kickTilt = useCallback(() => {
    if (tiltRaf.current === null) {
      tiltRaf.current = requestAnimationFrame(stepTilt);
    }
  }, [stepTilt]);

  useEffect(
    () => () => {
      if (tiltRaf.current !== null) cancelAnimationFrame(tiltRaf.current);
    },
    []
  );

  const onPointerTrack = (e: React.PointerEvent) => {
    if (reducedMotion || instant) return;
    if (phaseRef.current !== "idle" || dragRef.current) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    tiltTarget.current = { x: -ny * 1.2, y: nx * 1.6 };
    // 眩光锚点写在帧体上，.lb-sheen 继承
    frameRef.current?.style.setProperty("--lb-mx", `${(50 + nx * 26).toFixed(1)}%`);
    frameRef.current?.style.setProperty("--lb-my", `${(42 + ny * 22).toFixed(1)}%`);
    kickTilt();
  };
  const onPointerReset = () => {
    tiltTarget.current = { x: 0, y: 0 };
    kickTilt();
  };

  const scrimRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const displayLayerRef = useRef<HTMLDivElement>(null);
  const leavingLayerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  leavingRef.current = leaving;

  // prefers-reduced-motion：全部动效折叠为直切
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // —— 打开：墨色显影 + FLIP 抽片 ——

  /** 当前图就绪（缓存图在 ref 回调里同步置位）；首图就绪即起手 FLIP */
  const markReady = useCallback(() => {
    setImgReady(true);
    if (flipStartedRef.current) return;
    flipStartedRef.current = true;
    requestAnimationFrame(() => setFlipStageReady(true));
  }, []);

  useLayoutEffect(() => {
    // instant 模式不等首图就绪（rAF 饿帧环境下 setFlipStageReady 永不触发），
    // 挂载即直设终态
    if (!flipStageReady && !instant) return;
    const frame = frameRef.current;
    const scrim = scrimRef.current;
    if (!frame) return;

    // 墨色先显影（子元素随之浮现）
    if (scrim) {
      if (reducedMotion) {
        scrim.style.opacity = String(INK_OPACITY);
      } else {
        scrim.style.transition = "none";
        raf2(() => {
          if (!scrimRef.current) return;
          scrim.style.transition = `opacity ${SCRIM_MS}ms ${EASE}`;
          scrim.style.opacity = String(INK_OPACITY);
        });
      }
    }

    const o = originRectRef.current;
    if (reducedMotion || instant) {
      if (scrim) scrim.style.opacity = String(INK_OPACITY);
      frame.style.opacity = "1";
      if (phaseRef.current === "enter") phaseRef.current = "idle";
      return;
    }
    if (!o) {
      // 无起点（验证钩子 / 不可知来源）：自景深中淡入显影
      frame.style.transition = "none";
      frame.style.transform = "scale(0.96)";
      frame.style.filter = "blur(12px) brightness(0.6)";
      raf2(() => {
        if (!frameRef.current) return;
        frame.style.transition = `transform ${FLIP_MS}ms ${EASE}, opacity ${FLIP_MS}ms ${EASE}, filter ${FLIP_MS}ms ${EASE}`;
        frame.style.opacity = "1";
        frame.style.transform = "";
        frame.style.filter = "";
      });
      return;
    }

    // FLIP：起点 = 被点卡片，倒放起步后向终态过渡（相纸显影：由虚转实）。
    // 帧初始 opacity 0，起步帧在绘制前接管，避免终态位置闪现
    const f = frame.getBoundingClientRect();
    const s = o.width / Math.max(f.width, 1);
    const dx = o.left + o.width / 2 - (f.left + f.width / 2);
    const dy = o.top + o.height / 2 - (f.top + f.height / 2);
    frame.style.transition = "none";
    frame.style.opacity = "1";
    frame.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    frame.style.borderRadius = `${16 / Math.max(s, 0.001)}px`;
    frame.style.filter = "blur(14px) brightness(0.5) saturate(0.85)";
    raf2(() => {
      if (!frameRef.current) return;
      frame.style.transition = `transform ${FLIP_MS}ms ${EASE}, filter ${FLIP_MS}ms ${EASE}, border-radius ${FLIP_MS}ms ${EASE}`;
      frame.style.transform = "";
      frame.style.borderRadius = "";
      frame.style.filter = "";
    });
    const t = setTimeout(() => {
      if (phaseRef.current === "enter") phaseRef.current = "idle";
    }, FLIP_MS + 60);
    return () => clearTimeout(t);
  }, [flipStageReady, reducedMotion, instant]);

  // —— 换片：拉焦点（新片自景深拉清晰，旧片虚化暗退）——

  const go = useCallback(
    (target: number, dirOverride?: 1 | -1, fromPx = 0) => {
      if (phaseRef.current === "exit" || len === 0) return;
      const cur = displayRef.current;
      const next = ((target % len) + len) % len;
      if (next === cur) return;
      const dir = dirOverride ?? (next > cur ? 1 : -1);

      // 帧尺寸随照片比例变化：记录旧矩形，挂载后从旧尺寸形变过去
      const frame = frameRef.current;
      prevFrameRectRef.current = frame?.getBoundingClientRect() ?? null;

      displayRef.current = next;
      if (!reducedMotion) {
        pendingEnterRef.current = { dir };
        setLeaving({ index: cur, dir, from: fromPx });
      }
      onNavigate?.(next);
      setImgReady(false);
      setDisplay(next);
    },
    [len, onNavigate, reducedMotion]
  );

  const navigate = useCallback(
    (dir: 1 | -1, fromPx = 0) => {
      go(displayRef.current + dir, dir, fromPx);
    },
    [go]
  );

  // 新片入场：自景深（位移 + 失焦 + 压暗）拉到焦平面
  useLayoutEffect(() => {
    const el = displayLayerRef.current;
    if (!el) return;
    const pending = pendingEnterRef.current;
    if (reducedMotion || !pending) return;
    pendingEnterRef.current = null;

    const w = el.clientWidth || 640;
    const inX = Math.max(w * 0.055, 56) * pending.dir;
    el.style.transition = "none";
    el.style.transform = `translateX(${inX}px) scale(0.992)`;
    el.style.opacity = "0";
    el.style.filter = "blur(14px) brightness(0.55) saturate(0.85)";
    raf2(() => {
      if (!displayLayerRef.current) return;
      el.style.transition = `transform ${ENTER_MS}ms ${EASE}, opacity ${ENTER_MS}ms ${EASE}, filter ${ENTER_MS}ms ${EASE}`;
      el.style.transform = "";
      el.style.opacity = "";
      el.style.filter = "";
    });
  }, [display, reducedMotion]);

  // 帧尺寸形变（照片比例不同 时）
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const prev = prevFrameRectRef.current;
    prevFrameRectRef.current = null;
    if (!frame || !prev || reducedMotion) return;
    const now = frame.getBoundingClientRect();
    const sx = prev.width / Math.max(now.width, 1);
    const sy = prev.height / Math.max(now.height, 1);
    if (Math.abs(sx - 1) < 0.004 && Math.abs(sy - 1) < 0.004) return;
    const dx = prev.left + prev.width / 2 - (now.left + now.width / 2);
    const dy = prev.top + prev.height / 2 - (now.top + now.height / 2);
    frame.style.transition = "none";
    frame.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    raf2(() => {
      if (!frameRef.current) return;
      frame.style.transition = `transform ${ENTER_MS}ms ${EASE}`;
      frame.style.transform = "";
    });
  }, [display, reducedMotion]);

  // 旧片退场：从当前位移（拖拽中断时带 offset）虚化暗出
  useLayoutEffect(() => {
    const el = leavingLayerRef.current;
    if (!el || !leaving) return;
    if (reducedMotion) {
      setLeaving(null);
      return;
    }
    const w = el.clientWidth || 640;
    const outX = -Math.max(w * 0.06, 64) * leaving.dir;
    el.style.transition = "none";
    el.style.transform = `translateX(${leaving.from}px)`;
    raf2(() => {
      if (!leavingLayerRef.current) return;
      el.style.transition = `transform ${LEAVE_MS}ms ${EASE}, opacity ${LEAVE_MS}ms ${EASE}, filter ${LEAVE_MS}ms ${EASE}`;
      el.style.transform = `translateX(${outX}px) scale(1.018)`;
      el.style.opacity = "0";
      el.style.filter = "blur(12px) brightness(0.5) saturate(0.8)";
    });
    const t = setTimeout(() => setLeaving(null), LEAVE_MS + 80);
    return () => clearTimeout(t);
  }, [leaving, reducedMotion]);

  // —— 关闭：收回卡片原位 ——

  const requestClose = useCallback(() => {
    if (phaseRef.current === "exit") return;
    phaseRef.current = "exit";
    const frame = frameRef.current;
    const scrim = scrimRef.current;
    const o = resolveOrigin(displayRef.current);

    if (reducedMotion) {
      onClose();
      return;
    }
    if (!frame || !o) {
      if (scrim) {
        scrim.style.transition = `opacity 340ms ${EASE}`;
        scrim.style.opacity = "0";
      }
      setTimeout(onClose, 360);
      return;
    }
    const f = frame.getBoundingClientRect();
    const s = o.width / Math.max(f.width, 1);
    const dx = o.left + o.width / 2 - (f.left + f.width / 2);
    const dy = o.top + o.height / 2 - (f.top + f.height / 2);
    frame.style.transition = `transform ${FLIP_MS}ms ${EASE}, filter ${FLIP_MS}ms ${EASE}, border-radius ${FLIP_MS}ms ${EASE}`;
    frame.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    frame.style.borderRadius = `${16 / Math.max(s, 0.001)}px`;
    frame.style.filter = "blur(10px) brightness(0.55) saturate(0.85)";
    if (scrim) {
      scrim.style.transition = `opacity 460ms ${EASE}`;
      scrim.style.opacity = "0";
    }
    setTimeout(onClose, FLIP_MS + 40);
  }, [onClose, reducedMotion, resolveOrigin]);

  // 滚动锁 + 焦点进出的灯箱
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);

  // 键盘：Esc 关闭，方向键切换
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestClose();
      } else if (e.key === "ArrowRight") {
        navigate(1);
      } else if (e.key === "ArrowLeft") {
        navigate(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, requestClose]);

  // 滚轮 / 触摸板横向滑动切换（节流）
  const onWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - wheelAtRef.current < 420) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 12) return;
    wheelAtRef.current = now;
    navigate(d > 0 ? 1 : -1);
  };

  // —— 拖拽跟手：阻尼 0.55，过阈值甩出换片，不足弹回 ——

  const onPointerDown = (e: React.PointerEvent) => {
    if (phaseRef.current !== "idle" || leavingRef.current || len <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: e.pointerId, startX: e.clientX, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      const frame = frameRef.current;
      if (frame) frame.style.transition = "none";
    }
    if (d.moved) {
      frameRef.current?.style.setProperty(
        "transform",
        `translateX(${(dx * 0.55).toFixed(1)}px)`
      );
    }
  };
  const endDrag = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.id) return;
    dragRef.current = null;
    if (!d.moved) return;
    const dx = e.clientX - d.startX;
    const frame = frameRef.current;
    if (!frame) return;
    if (Math.abs(dx) > 72) {
      const dir = dx < 0 ? 1 : -1;
      const offset = dx * 0.55;
      frame.style.transform = "";
      navigate(dir, offset);
    } else {
      frame.style.transition = `transform 360ms ${EASE}`;
      frame.style.transform = "";
    }
  };

  if (len === 0) return null;

  const photo = photos[display];
  // instant 模式跳过入场动画（headless 下 CSS 动画冻在 delay 前的 opacity:0）
  const uiRise = instant ? undefined : "lb-ui-rise";

  return createPortal(
    <div
      ref={scrimRef}
      role="dialog"
      aria-modal="true"
      aria-label={`查看照片：${photo.alt}`}
      className="fixed inset-0 z-[90] flex items-center justify-center backdrop-blur-2xl"
      style={{ background: `rgb(${INK} / ${INK_OPACITY})`, opacity: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      onWheel={onWheel}
      onPointerMove={onPointerTrack}
      onPointerLeave={onPointerReset}
    >
      {/* 暗房腔体：渐晕收边 + 顶光托底 + 缓浮尘粒（装饰层，均不接指针） */}
      <div aria-hidden="true" className="lb-vignette pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="lb-stage pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="lb-dust lb-dust-a pointer-events-none" />
      <div aria-hidden="true" className="lb-dust lb-dust-b pointer-events-none" />

      {/* 照片帧（FLIP 主体；拖拽作用于整帧） */}
      <figure
        ref={frameRef}
        style={{
          opacity: 0,
          perspective: "1200px",
          background: `rgb(${INK} / 0.92)`,
        }}
        className="lb-frame relative overflow-hidden rounded-2xl border border-white/10 shadow-[0_48px_140px_-32px_rgba(0,0,0,0.85)]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {leaving && (
          <div
            ref={leavingLayerRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- 灯箱用原生 img 保持原分辨率 */}
            <img
              src={photos[leaving.index].src}
              alt=""
              draggable={false}
              className="lb-img block max-h-[74vh] w-auto max-w-[92vw] object-contain select-none md:max-w-[80vw]"
            />
          </div>
        )}
        {/* 指针视差层：整幅随光标微倾（拖拽仍作用于帧体，两层互不打架） */}
        <div
          ref={tiltRef}
          className="will-change-transform"
          style={{ transform: "rotateX(0deg) rotateY(0deg)" }}
        >
          <div
            ref={displayLayerRef}
            className="flex items-center justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- 灯箱用原生 img 保持原分辨率 */}
            <img
              src={photo.src}
              alt={photo.alt}
              draggable={false}
              ref={(el) => {
                if (el?.complete && el.naturalWidth > 0) markReady();
              }}
              onLoad={markReady}
              className={cn(
                "lb-img block max-h-[74vh] w-auto max-w-[92vw] object-contain select-none transition-opacity duration-300 md:max-w-[80vw]",
                !imgReady && !instant && "opacity-0",
                imgReady && !reducedMotion && !instant && "photo-breathe"
              )}
            />
          </div>
        </div>

        {/* 玻璃眩光：随指针游移的柔光（soft-light，极轻） */}
        <div aria-hidden="true" className="lb-sheen pointer-events-none absolute inset-0" />

        {/* 显影扫描：新片就绪即一道亮线自上而下掠过（相纸显影的镜头化） */}
        {imgReady && !instant && !reducedMotion && (
          <div
            key={display}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <span className="lb-scan-beam" />
          </div>
        )}

        {/* 取景器刻记：四角准括向内锁定 + 四边中点刻度（仪器细线，不抢片） */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-[10px]">
          <span
            className={cn(
              "lb-bracket left-0 top-0 border-l border-t",
              !instant && !reducedMotion && "lb-bracket-in"
            )}
            style={{ animationDelay: "0.46s" }}
          />
          <span
            className={cn(
              "lb-bracket right-0 top-0 border-r border-t",
              !instant && !reducedMotion && "lb-bracket-in"
            )}
            style={{ animationDelay: "0.52s" }}
          />
          <span
            className={cn(
              "lb-bracket bottom-0 left-0 border-b border-l",
              !instant && !reducedMotion && "lb-bracket-in"
            )}
            style={{ animationDelay: "0.58s" }}
          />
          <span
            className={cn(
              "lb-bracket bottom-0 right-0 border-b border-r",
              !instant && !reducedMotion && "lb-bracket-in"
            )}
            style={{ animationDelay: "0.64s" }}
          />
          <span
            className={cn(
              "lb-tick left-1/2 top-0 h-2 w-px -translate-x-1/2",
              !instant && !reducedMotion && "lb-tick-in"
            )}
            style={{ animationDelay: "0.7s" }}
          />
          <span
            className={cn(
              "lb-tick left-1/2 bottom-0 h-2 w-px -translate-x-1/2",
              !instant && !reducedMotion && "lb-tick-in"
            )}
            style={{ animationDelay: "0.7s" }}
          />
          <span
            className={cn(
              "lb-tick left-0 top-1/2 h-px w-2 -translate-y-1/2",
              !instant && !reducedMotion && "lb-tick-in"
            )}
            style={{ animationDelay: "0.7s" }}
          />
          <span
            className={cn(
              "lb-tick right-0 top-1/2 h-px w-2 -translate-y-1/2",
              !instant && !reducedMotion && "lb-tick-in"
            )}
            style={{ animationDelay: "0.7s" }}
          />
        </div>
      </figure>

      {/* 关闭 — 极简 ×，无底座 */}
      <button
        ref={closeBtnRef}
        type="button"
        aria-label="关闭灯箱"
        onClick={requestClose}
        className={cn(uiRise, "press absolute right-4 top-4 z-10 rounded-sm p-2.5 text-white/60 outline-none transition-all duration-300 hover:rotate-90 hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-white/40 md:right-7 md:top-7")}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>

      {/* 前后 — 与环廊同款极简 chevron（窄屏交给拖拽） */}
      <button
        type="button"
        aria-label="上一张"
        onClick={() => navigate(-1)}
        className={cn(uiRise, "press absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 p-3 text-white/50 transition-all duration-300 hover:-translate-x-0.5 hover:text-white sm:block md:left-5")}
        style={{ animationDelay: "0.32s" }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="下一张"
        onClick={() => navigate(1)}
        className={cn(uiRise, "press absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 p-3 text-white/50 transition-all duration-300 hover:translate-x-0.5 hover:text-white sm:block md:right-5")}
        style={{ animationDelay: "0.32s" }}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>

      {/* 底部：计数与图注（key 重挂载，随换片升入）+ 刻度线 */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3.5 pb-6 md:pb-8">
        <div
          className={cn(uiRise)}
          style={{ animationDelay: "0.26s" }}
          aria-live="polite"
        >
          <p
            key={display}
            className={cn(!instant && "caption-rise", "text-center font-mono text-xs text-white/70")}
          >
            <span className="tabular text-white/90">
              {String(display + 1).padStart(2, "0")}
            </span>
            <span className="mx-1.5 text-white/40" aria-hidden="true">
              /
            </span>
            <span className="tabular">{String(len).padStart(2, "0")}</span>
            {photo.alt && (
              <>
                <span className="sr-only">{photo.alt}</span>
                <span aria-hidden="true" className="ml-4 tracking-[0.08em]">
                  <DecodeText
                    text={photo.alt}
                    enabled={!instant && !reducedMotion}
                  />
                </span>
              </>
            )}
          </p>
        </div>
        {len > 1 && (
          <div
            className={cn(uiRise, "flex items-center gap-1")}
            style={{ animationDelay: "0.34s" }}
          >
            {photos.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={`跳转到第 ${i + 1} 张`}
                aria-current={i === display}
                onClick={() => go(i)}
                className="press flex h-5 items-center px-0.5"
              >
                <span
                  className={cn(
                    "block rounded-full transition-all duration-500 ease-[var(--ease-out)]",
                    i === display
                      ? "h-[3px] w-7 bg-white/85"
                      : "h-[2px] w-2.5 bg-white/25 hover:bg-white/55"
                  )}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default PhotoLightbox;
