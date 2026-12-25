import type { NextRequest } from 'next/server'
import { proxyApiRequest } from '@/lib/api-proxy'

const BACKEND_API_URL =
  process.env.BACKEND_API_URL || 'http://localhost:8000/api/v1'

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
