import { Pagination as KumoPagination } from '@cloudflare/kumo'
import type { Page } from '../api/types'

/** Filas por página en todas las listas paginadas. */
export const PAGE_SIZE = 10

const labels = {
  firstPage: 'Primera página',
  previousPage: 'Página anterior',
  nextPage: 'Página siguiente',
  lastPage: 'Última página',
  pageNumber: 'Número de página',
  pageSize: 'Tamaño de página',
}

/** Paginación de una respuesta paginada de la API. No se muestra si todo cabe en una página. */
export function Pagination({ data, onChange }: { data?: Page<unknown>; onChange: (page: number) => void }) {
  if (!data || data.total <= data.page_size) return null
  const { page, page_size: pageSize, total } = data
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div className="mt-3">
      <KumoPagination page={page} setPage={onChange} perPage={pageSize} totalCount={total} labels={labels}>
        <KumoPagination.Info>
          {() => (
            <span className="tabular-nums">
              {from}–{to} de {total}
            </span>
          )}
        </KumoPagination.Info>
        <KumoPagination.Controls />
      </KumoPagination>
    </div>
  )
}
