import { useAuth } from '../auth/context'

export function HomePage() {
  const { user } = useAuth()
  return (
    <div>
      <h1 className="text-2xl font-semibold">Hola, {user?.name}</h1>
      <p className="mt-2 text-slate-600">Bienvenido a Rumbo.</p>
    </div>
  )
}
