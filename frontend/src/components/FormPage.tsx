import { ArrowLeftIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { PageHeader } from './PageHeader'
import { Link, Muted } from './ui'

/**
 * Pantalla de un formulario (nuevo, editar): una columna centrada, sin tarjeta, con un enlace para
 * volver a donde se estaba. `description` solo para un dato que el formulario no muestre por sí solo.
 */
export function FormPage({
  back,
  title,
  description,
  children,
}: {
  back: { href: string; label: string }
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-sm">
        <ArrowLeftIcon size={14} />
        {back.label}
      </Link>
      <PageHeader title={title} />
      {description && (
        <p className="-mt-4 mb-6">
          <Muted>{description}</Muted>
        </p>
      )}
      {children}
    </div>
  )
}
