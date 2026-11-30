// A saga (plan, correction, opening act and optional world clocks) has one
// time budget. A timeout is local to this planning operation, not a Stop of
// the enclosing activation or chapter-close job. Its signal also reaches
// the transports so an HTTP body that never finishes cannot hold the table.
export type ArcPlanningCallOptions = { timeoutMs: number; signal: AbortSignal };

export function createArcPlanningBudget(
  callTimeoutMs: number,
  parent?: AbortSignal,
  totalMs = 2 * callTimeoutMs,
) {
  const controller = new AbortController();
  const signal = parent ? AbortSignal.any([parent, controller.signal]) : controller.signal;
  const deadline = performance.now() + totalMs;
  const timer = setTimeout(() => controller.abort(), totalMs);
  const remaining = () => Math.max(0, Math.ceil(deadline - performance.now()));
  const stopped = () => {
    if (!signal.aborted && remaining() === 0) controller.abort();
    return signal.aborted;
  };

  // Even a transport waiting for a slot, probing a backend, or unable to
  // abort immediately cannot keep the campaign queue waiting. Only its
  // result is raced here: all game-state writes stay with the caller.
  async function run<T>(work: (options: ArcPlanningCallOptions) => Promise<T>): Promise<T | null> {
    if (stopped()) return null;
    let cancel = () => {};
    const cancelled = new Promise<null>((resolve) => {
      cancel = () => resolve(null);
      signal.addEventListener("abort", cancel, { once: true });
    });
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => stopped() ? null : work({ signal, timeoutMs: Math.min(callTimeoutMs, remaining()) })),
        cancelled,
      ]);
      return stopped() ? null : result;
    } catch (error) {
      if (stopped()) return null;
      throw error;
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }

  return {
    run,
    stopped,
    close: () => {
      clearTimeout(timer);
      controller.abort();
    },
  };
}

export type ArcPlanningBudget = ReturnType<typeof createArcPlanningBudget>;
