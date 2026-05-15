import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api/client'
import type { Role, User } from '../api/types'
import { useAuth } from '../auth/context'
import { Badge } from '../components/Badge'
import { PageHeader } from '../components/PageHeader'
import { Table, Td, Th } from '../components/Table'
import { Button, Card, ErrorMessage, Field, Input, Select } from '../components/ui'
import { roleLabels } from '../lib/labels'

export function UsersPage() {
  const { user: me } = useAuth()
  const queryClient = useQueryClient()
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') })

  const update = useMutation({
    mutationFn: ({ id, ...changes }: { id: number; role?: Role; active?: boolean }) =>
      api<User>(`/users/${id}`, { method: 'PATCH', body: changes }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  return (
    <div className="space-y-6">
      <PageHeader title="Usuarios" />
      <ErrorMessage error={users.error ?? update.error} />
      <Table>
        <thead>
          <tr>
            <Th>Nombre</Th>
            <Th>Correo</Th>
            <Th>Rol</Th>
            <Th>Estado</Th>
            <Th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.data?.map((user) => (
            <tr key={user.id} className={user.active ? '' : 'text-slate-400'}>
              <Td className="font-medium">{user.name}</Td>
              <Td>{user.email}</Td>
              <Td>
                <Select
                  className="w-40"
                  value={user.role}
                  onChange={(e) => update.mutate({ id: user.id, role: e.target.value as Role })}
                >
                  {Object.entries(roleLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Td>
              <Td>{user.active ? <Badge tone="green">Activo</Badge> : <Badge>Inactivo</Badge>}</Td>
              <Td className="text-right">
                {user.id !== me?.id && (
                  <button
                    className="text-sm text-teal-700 hover:underline"
                    onClick={() => update.mutate({ id: user.id, active: !user.active })}
                  >
                    {user.active ? 'Desactivar' : 'Reactivar'}
                  </button>
                )}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <NewUserForm />
    </div>
  )
}

function NewUserForm() {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('mechanic')
  const [password, setPassword] = useState('')

  const create = useMutation({
    mutationFn: () => api<User>('/users', { method: 'POST', body: { name, email, role, password } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setName('')
      setEmail('')
      setPassword('')
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <Card className="p-6">
      <h2 className="mb-4 text-lg font-semibold">Nuevo usuario</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorMessage error={create.error} />
        <div className="grid grid-cols-4 gap-4">
          <Field label="Nombre">
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Correo">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Rol">
            <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {Object.entries(roleLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Contraseña temporal">
            <Input required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={create.isPending}>
            Crear usuario
          </Button>
        </div>
      </form>
    </Card>
  )
}
