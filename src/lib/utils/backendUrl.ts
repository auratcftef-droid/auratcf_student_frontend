export const getBackendUrl = (): string => {
  if (typeof window !== 'undefined') {
    return (window as any).__NEXT_PUBLIC_API_URL__ || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/api'
  }
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3003/api'
}

export const getBackendOrigin = (): string => {
  return getBackendUrl().replace(/\/api\/?$/, '')
}

export const getSocketUrl = (): string => {
  if (typeof window !== 'undefined') {
    return (window as any).__NEXT_PUBLIC_SOCKET_URL__ || process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3003'
  }
  return process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3003'
}
