export const MAX_LOG_BUFFER_CHARS = 1_500_000

export function appendLogChunk(
  existing: string,
  chunk: string,
  maxChars: number = MAX_LOG_BUFFER_CHARS,
): { content: string; trimmed: boolean } {
  const combined = existing + chunk
  if (combined.length <= maxChars) {
    return { content: combined, trimmed: false }
  }

  let sliced = combined.slice(combined.length - maxChars)
  const firstNewline = sliced.indexOf('\n')
  if (firstNewline !== -1 && firstNewline < sliced.length / 2) {
    sliced = sliced.slice(firstNewline + 1)
  }
  return { content: sliced, trimmed: true }
}
