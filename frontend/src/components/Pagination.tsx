import { Pagination as KumoPagination } from '@cloudflare/kumo'

const labels = {
  firstPage: 'Primera página',
  previousPage: 'Página anterior',
  nextPage: 'Página siguiente',
  lastPage: 'Última página',
  pageNumber: 'Número de página',
  pageSize: 'Tamaño de página',
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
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
