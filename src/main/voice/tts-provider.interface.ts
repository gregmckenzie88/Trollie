export interface ITtsProvider {
  /** Speak text. Resolves when speech finishes. */
  speak(text: string): Promise<void>
  /** Kill any in-progress speech immediately. */
  cancel(): void
  /** Release all resources. */
  destroy(): void
}
