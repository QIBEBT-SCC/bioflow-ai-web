import type { NextRequest } from 'next/server'
import { proxyApiRequest } from '@/lib/api-proxy'

const configuredBackendUrl =
  process.env.BACKEND_API_URL || 'http://localhost:8000/api/v1'
const BACKEND_API_URL = /\/api\/v1\/?$/.test(configuredBackendUrl)
  ? configuredBackendUrl.replace(/\/api\/v1\/?$/, '/api/v2')
  : `${configuredBackendUrl.replace(/\/$/, '')}/api/v2`

type RouteContext = { params: Promise<{ path: string[] }> }

export async function GET(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}

export async function HEAD(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  return proxyApiRequest(request, BACKEND_API_URL, (await params).path)
}
