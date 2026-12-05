export async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.method ? JSON.stringify(options.body ?? {}) : undefined,
  })
  if (response.status === 204) return
  const result = await response.json()
  if (!response.ok) {
    const error = new Error(result.message || 'Não foi possível concluir a operação.')
    error.status = response.status
    throw error
  }
  return result
}

export const money = value => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL',
}).format(value)

export const dateLabel = date => date.split('-').reverse().join('/')
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
