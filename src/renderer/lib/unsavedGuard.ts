type Guard = () => Promise<boolean>

let guard: Guard | null = null

/** Registered by useFileOps: resolves true when it is safe to discard the current project. */
export function registerUnsavedGuard(next: Guard | null): void {
  guard = next
}

/** Offers Save / Discard / Cancel when there is unsaved work. True = OK to proceed. */
export async function ensureSavedOrDiscarded(): Promise<boolean> {
  return guard ? guard() : true
}
