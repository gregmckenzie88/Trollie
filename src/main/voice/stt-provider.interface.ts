export interface ISttProvider {
  /**
   * Record audio for up to maxDurationMs, then transcribe.
   * Resolves with the transcript string (empty string if nothing detected).
   */
  transcribe(maxDurationMs: number): Promise<string>
  /** Abort an in-progress recording/transcription. */
  abort(): void
  /** Release all resources. */
  destroy(): void
}
