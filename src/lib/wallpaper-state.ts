export type WallpaperSource = { type: string; src: string; poster: string | null };
export type WallpaperScene = { kind: "image" | "video" | "web" | "gif" | "gif-cluster"; src: string; poster: string | null; items?: WallpaperSource[] };
export type WallpaperEnvironment = { ready: boolean; hidden: boolean; reducedMotion: boolean; visible: boolean };

export function buildWallpaperScenes(sources: WallpaperSource[], wide: boolean, failed = new Set<string>()): WallpaperScene[] {
  const available = sources.filter(source => !failed.has(source.src));
  const scenes: WallpaperScene[] = available
    .filter(source => source.type === "video" || source.type === "web" || source.type === "image" || (!wide && source.type === "gif"))
    .map(source => ({ ...source, kind: source.type as "image" | "video" | "web" | "gif" }));
  const gifs = available.filter(source => source.type === "gif");
  if (wide && gifs.length) scenes.push({ kind: "gif-cluster", src: gifs[0].src, poster: null, items: gifs });
  return scenes;
}

export function getWallpaperPlayback(environment: WallpaperEnvironment) {
  const enabled = environment.ready && !environment.hidden;
  const dynamic = enabled && !environment.reducedMotion;
  const active = dynamic && environment.visible;
  return { mountVideo: dynamic, mountAnimated: active, showPoster: enabled && environment.reducedMotion, playVideo: active, rotate: active };
}
