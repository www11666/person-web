import { applyWallpaperHidden, readWallpaperHidden, subscribeWallpaperHidden, WALLPAPER_PREF_KEY } from "./wallpaper-pref";

describe("壁纸开关通知", () => {
  let target: EventTarget;
  let storage: Map<string, string>;
  let classes: Set<string>;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

  beforeEach(() => {
    target = new EventTarget();
    storage = new Map();
    classes = new Set();
    Object.defineProperty(globalThis, "window", { configurable: true, value: Object.assign(target, {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    }) });
    Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: { classList: {
      contains: (name: string) => classes.has(name),
      toggle: (name: string, force: boolean) => force ? classes.add(name) : classes.delete(name),
    } } } });
  });

  afterEach(() => {
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else Reflect.deleteProperty(globalThis, "document");
  });

  it("同页关闭/开启时通知媒体组件，取消订阅后不再通知", () => {
    const observed: boolean[] = [];
    const unsubscribe = subscribeWallpaperHidden(() => observed.push(readWallpaperHidden()));
    applyWallpaperHidden(true);
    expect(classes.has("wp-off")).toBe(true);
    applyWallpaperHidden(false);
    expect(observed).toEqual([true, false]);
    unsubscribe();
    applyWallpaperHidden(true);
    expect(observed).toEqual([true, false]);
  });

  it("其他标签页修改偏好时同步视觉和播放状态", () => {
    let hidden = false;
    const unsubscribe = subscribeWallpaperHidden(() => { hidden = readWallpaperHidden(); });
    storage.set(WALLPAPER_PREF_KEY, "1");
    const event = Object.assign(new Event("storage"), { key: WALLPAPER_PREF_KEY });
    target.dispatchEvent(event);
    expect(hidden).toBe(true);
    expect(classes.has("wp-off")).toBe(true);
    unsubscribe();
  });

  it("浏览器禁止存储时仍能关闭并通知媒体卸载", () => {
    window.localStorage.getItem = () => { throw new Error("Storage blocked"); };
    window.localStorage.setItem = () => { throw new Error("Storage blocked"); };
    let hidden = false;
    const unsubscribe = subscribeWallpaperHidden(() => { hidden = readWallpaperHidden(); });
    applyWallpaperHidden(true);
    expect(hidden).toBe(true);
    unsubscribe();
  });
});
