export type RpcErrorLike = {
  message?: string | null;
  details?: string | null;
  code?: string | null;
};

const transientPattern =
  /fetch failed|timeout|aborted|econnreset|etimedout|econnrefused|epipe|und_err_|socket|network/i;

export function isTransientFetchError(error: RpcErrorLike | null | undefined): boolean {
  if (!error) return false;
  if (typeof error.code === "string" && error.code.trim().length > 0) return false;
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  return transientPattern.test(text);
}

export async function retryTransientRead<T, E extends RpcErrorLike>(
  run: (signal: AbortSignal) => PromiseLike<{ data: T; error: E | null }>,
  opts?: { timeoutMs?: number; delayMs?: number; attempts?: number },
): Promise<{ data: T; error: E | null }> {
  const timeoutMs = opts?.timeoutMs ?? 5000;
  const delayMs = opts?.delayMs ?? 150;
  const attempts = Math.max(1, opts?.attempts ?? 2);
  let last!: { data: T; error: E | null };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    last = await run(AbortSignal.timeout(timeoutMs));
    if (!last.error || attempt === attempts || !isTransientFetchError(last.error)) {
      return last;
    }
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return last;
}
