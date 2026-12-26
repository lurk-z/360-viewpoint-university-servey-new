export function afterIdle(callback: () => void, timeout = 900): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, Math.min(timeout, 150));
  return () => window.clearTimeout(id);
}
