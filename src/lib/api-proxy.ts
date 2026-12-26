import { type NextRequest, NextResponse } from 'next/server'

export async function proxyApiRequest(
  request: NextRequest,
  baseUrl: string,
  pathSegments: string[],
): Promise<NextResponse> {
  const path = pathSegments.join('/')
  const targetUrl = `${baseUrl}/${path}${request.nextUrl.search}`

  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.delete('connection')
  headers.delete('transfer-encoding')

  const method = request.method
  const hasBody = method !== 'GET' && method !== 'HEAD' && request.body !== null

  const response = await fetch(targetUrl, {
    method,
    headers,
    signal: headers.get('accept')?.includes('text/event-stream')
      ? request.signal
      : undefined,
    ...(hasBody
      ? {
          body: request.body,
          duplex: 'half' as const,
        }
      : {}),
  })

  const responseHeaders = new Headers(response.headers)
  responseHeaders.delete('transfer-encoding')
  // Node fetch transparently decompresses response.body while keeping upstream headers.
  if (responseHeaders.has('content-encoding')) {
    responseHeaders.delete('content-encoding')
    responseHeaders.delete('content-length')
  }

  const contentType = (responseHeaders.get('content-type') ?? '').toLowerCase()
  if (contentType.includes('text/event-stream')) {
    responseHeaders.set('cache-control', 'no-cache, no-transform')
    responseHeaders.set('x-accel-buffering', 'no')
  }

  const proxied = new NextResponse(method === 'HEAD' ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  })
  if (response.status === 401 && request.cookies.has('session_id')) {
    proxied.cookies.delete('session_id')
    proxied.cookies.delete('csrf_token')
    proxied.cookies.delete('access_token')
    proxied.cookies.delete('refresh_token')
  }
  return proxied
}
