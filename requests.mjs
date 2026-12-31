// Older mobile browsers lack AbortSignal.any/timeout. Keep the deadline active
// while reading the body, and distinguish a cancelled search from a timeout.
export async function request(url, signal, ms, read) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, ms);
  try {
    const response = await fetch(url, {
      credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal
    });
    return await read(response);
  } catch (issue) {
    if (controller.signal.aborted && !signal?.aborted) throw new DOMException("Timeout", "TimeoutError");
    throw issue;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
