'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type React from 'react'
import { useEffect, useState } from 'react'
import { ClientApiError } from '@/lib/api-client'
import { subscribeCacheSync } from '@/lib/cache-sync'

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // 30秒内数据视为新鲜，避免长时间展示过期数据
            staleTime: 30 * 1000,
            // 10分钟后清除未使用的缓存
            gcTime: 10 * 60 * 1000,
            // 权限/资源不存在错误不重试，其余失败重试1次
            retry: (failureCount, error) =>
              !(
                error instanceof ClientApiError &&
                [401, 403, 404].includes(error.status)
              ) && failureCount < 1,
            // 默认关闭全局切回窗口自动重新验证，由各高频域按需开启
            refetchOnWindowFocus: false,
          },
        },
      }),
  )

  useEffect(() => subscribeCacheSync(queryClient), [queryClient])

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}
