/** Trigger a browser-native streaming download without buffering into JS memory. */
export function triggerNativeDownload(url: string): void {
  const link = document.createElement('a')
  link.href = url
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
}

export function attachmentFilename(
  disposition: string | null,
  fallback: string,
) {
  const encoded = disposition?.match(
    /(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i,
  )
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim())
    } catch {
      // Malformed percent escapes can still have a valid filename fallback.
    }
  }
  const plain = disposition?.match(
    /(?:^|;)\s*filename\s*=\s*(?:"((?:\\.|[^"])*)"|([^;]+))/i,
  )
  return plain?.[1]?.replace(/\\(.)/g, '$1') || plain?.[2]?.trim() || fallback
}

export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
