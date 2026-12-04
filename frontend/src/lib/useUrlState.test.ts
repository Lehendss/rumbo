import { describe, expect, it } from 'vitest'
import { withParams } from './useUrlState'

describe('withParams', () => {
  it('cambia varias claves de una vez y quita las vacías', () => {
    const next = withParams(new URLSearchParams('estado=pending&orden=-cuando'), { estado: '', id: '7' })
    expect(next.toString()).toBe('orden=-cuando&id=7')
  })
})
