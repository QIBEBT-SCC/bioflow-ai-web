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
