export interface ITtsProvider {
  /** Speak text. Resolves when speech finishes. */
  speak(text: string): Promise<void>
  /** Switch to a different voice. Takes effect on next speak() call. */
  setVoice(id: string): void
  /** Kill any in-progress speech immediately. */
  cancel(): void
  /** Release all resources. */
  destroy(): void
}
