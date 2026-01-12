import { useEffect, useState } from 'react'

export default function App() {
  const [apiStatus, setApiStatus] = useState('…')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { status: string }) => setApiStatus(data.status))
      .catch(() => setApiStatus('sin conexión'))
  }, [])

  return (
    <main className="mx-auto max-w-xl p-10">
      <h1 className="text-3xl font-semibold text-teal-700">Rumbo</h1>
      <p className="mt-2 text-slate-600">Gestión de flota · Transportes Rumbo Austral</p>
      <p className="mt-6 text-sm text-slate-500">API: {apiStatus}</p>
    </main>
  )
}
