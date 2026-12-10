import { describe, expect, it } from 'vitest'
import { LIMITS, validateTicket } from '@/lib/validateTicket.js'

const valid = {
  title: 'Impressora sem toner',
  category: 'hardware',
  affectedService: 'Impressora do piso 2',
  priority: 'medium',
  description: 'A impressora não imprime.',
}

describe('validateTicket', () => {
  it('aceita um formulário completo', () => {
    expect(validateTicket(valid)).toEqual({})
  })

  it('indica todos os campos em falta', () => {
    expect(Object.keys(validateTicket({})).sort()).toEqual(['affectedService', 'category', 'description', 'priority', 'title'])
  })

  it('trata um título só com espaços como vazio', () => {
    expect(validateTicket({ ...valid, title: '   ' }).title).toBe('Indique um título.')
  })

  it('conta o título sem os espaços das pontas', () => {
    const title = ` ${'a'.repeat(LIMITS.title)} `
    expect(validateTicket({ ...valid, title })).toEqual({})
  })

  it('rejeita um título com mais de 160 caracteres', () => {
    const errors = validateTicket({ ...valid, title: 'a'.repeat(LIMITS.title + 1) })
    expect(errors.title).toBe('O título tem no máximo 160 caracteres.')
  })

  it('rejeita categoria e prioridade desconhecidas', () => {
    const errors = validateTicket({ ...valid, category: 'outra', priority: 'urgent' })
    expect(errors.category).toBe('Escolha uma categoria.')
    expect(errors.priority).toBe('Escolha uma prioridade.')
  })

  it('rejeita uma descrição com mais de 5000 caracteres', () => {
    const errors = validateTicket({ ...valid, description: 'a'.repeat(LIMITS.description + 1) })
    expect(errors.description).toBe('A descrição tem no máximo 5000 caracteres.')
  })
})
