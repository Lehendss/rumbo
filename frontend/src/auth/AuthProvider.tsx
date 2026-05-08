import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ApiError, api } from '../api/client'
import type { Role, User } from '../api/types'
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
    // No usar queryClient.clear(): borraría también la consulta de 'me' que este
    // componente está observando, y la pantalla seguiría mostrando al usuario.
    queryClient.setQueryData(['me'], null)
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' })
  }

  const user = me.data ?? null

  function hasRole(...roles: Role[]) {
    return user !== null && roles.includes(user.role)
  }

  return (
    <AuthContext value={{ user, loading: me.isPending, login, logout, hasRole }}>
      {children}
    </AuthContext>
  )
}
