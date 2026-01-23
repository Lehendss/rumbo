import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ApiError, api } from '../api/client'
import type { User } from '../api/types'
import { AuthContext } from './context'

async function fetchMe(): Promise<User | null> {
  try {
    return await api<User>('/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const me = useQuery({ queryKey: ['me'], queryFn: fetchMe, staleTime: Infinity })

  async function login(email: string, password: string) {
    const user = await api<User>('/auth/login', { method: 'POST', body: { email, password } })
    queryClient.setQueryData(['me'], user)
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    queryClient.clear()
    queryClient.setQueryData(['me'], null)
  }

  return (
    <AuthContext value={{ user: me.data ?? null, loading: me.isPending, login, logout }}>
      {children}
    </AuthContext>
  )
}
