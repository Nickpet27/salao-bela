import { Router } from 'express'
import { db } from './db.js'
import { HttpError, role } from './auth.js'

const fields = {
  profissionais: { nome: 100, especialidade: 100, telefone: 30 },
  servicos: { nome: 100, descricao: 400 },
}

function catalogValues(table, body) {
  const values = Object.entries(fields[table]).map(([field, max]) => {
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (!value || value.length > max) throw new HttpError(400, 'Confira os campos do formulário.')
    return value
  })
  if (table === 'servicos') {
    const { preco, duracao } = body
    if (!Number.isFinite(preco) || preco < 0 || preco > 9999999.99 ||
        !Number.isInteger(duracao) || duracao < 15 || duracao > 480) {
      throw new HttpError(400, 'Informe um preço válido e uma duração de 15 a 480 minutos.')
    }
    values.push(preco, duracao)
  }
  if (typeof body.ativo !== 'boolean') throw new HttpError(400, 'Informe se o item está ativo.')
  return [...values, body.ativo]
}

export const catalog = Router()
for (const table of Object.keys(fields)) {
  const id = table === 'servicos' ? 'id_servico' : 'id_profissional'
  const columns = [...Object.keys(fields[table]), ...(table === 'servicos' ? ['preco', 'duracao'] : []), 'ativo']
  const endpoint = '/' + table

  catalog.get(endpoint, async (req, res) => {
    const visibleColumns = req.user.perfil === 'admin' ? columns : columns.filter(column => column !== 'telefone')
    const filter = req.user.perfil === 'admin' ? '' : ' WHERE ativo = TRUE'
    const [rows] = await db.query('SELECT ' + [id, ...visibleColumns].join(', ') + ' FROM ' + table + filter + ' ORDER BY nome')
    res.json(rows)
  })
  catalog.post(endpoint, role('admin'), async (req, res) => {
    const placeholders = columns.map(() => '?').join(', ')
    const [result] = await db.execute(
      'INSERT INTO ' + table + ' (' + columns.join(', ') + ') VALUES (' + placeholders + ')',
      catalogValues(table, req.body),
    )
    res.status(201).json({ [id]: result.insertId })
  })
  catalog.put(endpoint + '/:id', role('admin'), async (req, res) => {
    const [result] = await db.execute(
      'UPDATE ' + table + ' SET ' + columns.map(column => column + ' = ?').join(', ') + ' WHERE ' + id + ' = ?',
      [...catalogValues(table, req.body), req.params.id],
    )
    if (!result.affectedRows) throw new HttpError(404, 'Item não encontrado.')
    res.status(204).end()
  })
  catalog.delete(endpoint + '/:id', role('admin'), async (req, res) => {
    const [result] = await db.execute('DELETE FROM ' + table + ' WHERE ' + id + ' = ?', [req.params.id])
    if (!result.affectedRows) throw new HttpError(404, 'Item não encontrado.')
    res.status(204).end()
  })
}
