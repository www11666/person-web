/** Count actual bytes even when the transport omits Content-Length. */
export async function boundedBody(message: Request | Response, maxBytes: number) {
  if (Number(message.headers.get("content-length")) > maxBytes) return null;
  const reader = message.body?.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxBytes) {
          void reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  return Buffer.concat(chunks, length);
}
