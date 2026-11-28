/** Result of opening a project: null = cancelled, ok:false = could not be opened. */
export type OpenOutcome =
  | { ok: true; filePath: string; data: unknown }
  | { ok: false; error: string }
  | null

export interface RecoverySnapshot {
  /** Path the project was saved to, or null for an untitled project. */
  filePath: string | null
  savedAt: string
  data: unknown
}
