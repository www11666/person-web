export function isProjectCoverSource(source: string | null): source is string {
  if (!source || /[\\\s]/.test(source)) return false;
  if (source.startsWith("/")) return source.length > 1 && !source.startsWith("//");
  if (!/^https:\/\//i.test(source)) return false;

  try {
    const url = new URL(source);
    return Boolean(url.hostname && !url.username && !url.password);
  } catch {
    return false;
  }
}
