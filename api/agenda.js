import { Router } from 'express'
import { db, transaction } from './db.js'
import { HttpError, role } from './auth.js'

export const agenda = Router()
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
})

function validateSlot({ data_agendamento: date, horario: time }) {
  if (typeof date !== 'string' || typeof time !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:(00|15|30|45)$/.test(time)) {
    throw new HttpError(400, 'Selecione uma data e um horário em intervalos de 15 minutos.')
  }
  const parsed = new Date(date + 'T00:00:00Z')
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== date ||
      date + ' ' + time <= clock.format(new Date())) {
    throw new HttpError(400, 'Escolha um horário futuro.')
  }
  const [hour, minute] = time.split(':').map(Number)
  const start = hour * 60 + minute
  if (start < 540 || start >= 1080) throw new HttpError(400, 'O salão atende das 9h às 18h.')
  return start
}

agenda.get('/', async (req, res) => {
  const own = req.user.perfil === 'usuario'
  const [rows] = await db.execute(
    `SELECT a.*, p.nome AS profissional, s.nome AS servico, u.nome AS cliente,
       v.nota, v.comentario
     FROM agendamentos a
     JOIN profissionais p USING (id_profissional)
     JOIN servicos s USING (id_servico)
     JOIN perfis u ON u.user_id = a.user_id
     LEFT JOIN avaliacoes v USING (id_agendamento)
     ${own ? 'WHERE a.user_id = ?' : ''}
     ORDER BY a.data_agendamento DESC, a.horario DESC`,
    own ? [req.user.user_id] : [],
  )
  res.json(rows)
})

agenda.post('/', role('usuario'), async (req, res) => {
  const { id_profissional, id_servico, data_agendamento, horario } = req.body
  if (![id_profissional, id_servico].every(id => Number.isInteger(id) && id > 0)) {
    throw new HttpError(400, 'Selecione um serviço e um profissional.')
  }
  const start = validateSlot(req.body)
  const id = await transaction(async connection => {
    // O bloqueio do profissional serializa as reservas feitas para ele.
    const [[professional]] = await connection.execute(
      'SELECT ativo FROM profissionais WHERE id_profissional = ? FOR UPDATE', [id_profissional],
    )
    const [[service]] = await connection.execute(
      'SELECT ativo, duracao FROM servicos WHERE id_servico = ? FOR SHARE', [id_servico],
    )
    if (!professional?.ativo || !service?.ativo) throw new HttpError(400, 'Serviço ou profissional indisponível.')
    const end = start + service.duracao
    if (end > 1080) throw new HttpError(400, 'O atendimento precisa terminar até as 18h.')
    const [[conflict]] = await connection.execute(
      `SELECT id_agendamento FROM agendamentos
       WHERE id_profissional = ? AND data_agendamento = ? AND status <> 'cancelado'
       AND TIME_TO_SEC(horario) < ? AND TIME_TO_SEC(horario) + duracao_min * 60 > ?
       LIMIT 1 FOR UPDATE`,
      [id_profissional, data_agendamento, end * 60, start * 60],
    )
    if (conflict) throw new HttpError(409, 'O profissional já está ocupado nesse intervalo.')
    const [result] = await connection.execute(
      'INSERT INTO agendamentos (id_profissional, id_servico, user_id, data_agendamento, horario, duracao_min) VALUES (?, ?, ?, ?, ?, ?)',
      [id_profissional, id_servico, req.user.user_id, data_agendamento, horario, service.duracao],
    )
    return result.insertId
  })
  res.status(201).json({ id_agendamento: id })
})

agenda.patch('/:id/status', async (req, res) => {
  const { status } = req.body
  const admin = req.user.perfil === 'admin'
  if (status !== 'cancelado' && !(admin && status === 'concluido')) {
    throw new HttpError(403, 'Essa alteração não é permitida para seu perfil.')
  }
  const [result] = await db.execute(
    "UPDATE agendamentos SET status = ? WHERE id_agendamento = ? AND status = 'agendado'" +
      (admin ? '' : ' AND user_id = ?'),
    admin ? [status, req.params.id] : [status, req.params.id, req.user.user_id],
  )
  if (!result.affectedRows) throw new HttpError(404, 'Agendamento disponível para atualização não encontrado.')
  res.status(204).end()
})

agenda.post('/:id/avaliacao', role('usuario'), async (req, res) => {
  const { nota, comentario } = req.body
  if (!Number.isInteger(nota) || nota < 1 || nota > 5 || typeof comentario !== 'string' || comentario.length > 500) {
    throw new HttpError(400, 'A nota deve ser de 1 a 5 e o comentário pode ter até 500 caracteres.')
  }
  const [result] = await db.execute(
    `INSERT INTO avaliacoes (id_agendamento, user_id, nota, comentario)
     SELECT id_agendamento, user_id, ?, ? FROM agendamentos
     WHERE id_agendamento = ? AND user_id = ? AND status = 'concluido'`,
    [nota, comentario.trim(), req.params.id, req.user.user_id],
  )
  if (!result.affectedRows) throw new HttpError(404, 'Atendimento concluído não encontrado na sua agenda.')
  res.status(201).json({ id_avaliacao: result.insertId })
})
