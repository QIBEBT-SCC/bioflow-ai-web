export interface ParsedSseFrame {
  id?: string
  event?: string
  data?: string
}

/** Parse complete SSE frames from a buffered chunk, returning any trailing incomplete text. */
export function parseSseFrames(chunk: string): {
  frames: ParsedSseFrame[]
  remainder: string
} {
  const normalized = chunk.replace(/\r\n/g, '\n')
  const parts = normalized.split('\n\n')
  const remainder = parts.pop() ?? ''
  const frames: ParsedSseFrame[] = []

  for (const rawFrame of parts) {
    if (!rawFrame.trim()) continue
    const frame: ParsedSseFrame = {}
    const dataLines: string[] = []
    for (const line of rawFrame.split('\n')) {
      if (line.startsWith(':')) continue
      if (line.startsWith('id:')) {
        frame.id = line.slice(3).trim()
      } else if (line.startsWith('event:')) {
        frame.event = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart())
      }
    }
    if (dataLines.length > 0) {
      frame.data = dataLines.join('\n')
    }
    frames.push(frame)
  }

  return { frames, remainder }
}

/** Stream and decode SSE frames from a fetch Response body until completion or abort. */
export async function readSseStream(
  response: Response,
  signal: AbortSignal,
  onFrames: (frames: ParsedSseFrame[]) => void,
): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) return

  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const { frames, remainder } = parseSseFrames(buffer)
      buffer = remainder
      if (frames.length > 0) {
        onFrames(frames)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
