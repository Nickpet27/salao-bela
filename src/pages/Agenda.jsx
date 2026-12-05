import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, dateLabel } from '../api'
import { Field, Notice, PageTitle, QueryState } from '../components/UI'

const labels = { agendado: 'Agendado', concluido: 'Concluído', cancelado: 'Cancelado' }

function Appointment({ item, admin }) {
  const cache = useQueryClient()
  const [review, setReview] = useState(false)
  const resource = '/agendamentos/' + item.id_agendamento
  const update = useMutation({
    mutationFn: ({ path, method, body }) => api(resource + path, { method, body }),
    onSuccess: async () => {
      setReview(false)
      await cache.invalidateQueries({ queryKey: ['agenda'] })
    },
  })
  const change = status => update.mutate({ path: '/status', method: 'PATCH', body: { status } })

  function submitReview(event) {
    event.preventDefault()
    const { nota, comentario } = Object.fromEntries(new FormData(event.currentTarget))
    update.mutate({ path: '/avaliacao', method: 'POST', body: { nota: Number(nota), comentario } })
  }

  return <article className="panel appointment">
    <div className="appointment-head">
      <div>
        <p className="eyebrow">{dateLabel(item.data_agendamento)} · {item.horario.slice(0, 5)}</p>
        <h2>{item.servico}</h2>
        <p>{item.profissional} · {item.duracao_min} min</p>
        {admin && <p>Cliente {item.cliente}</p>}
      </div>
      <span className={'badge ' + item.status}>{labels[item.status]}</span>
    </div>
    {item.nota != null && <p className="rating">★ {item.nota}/5 {item.comentario && '· ' + item.comentario}</p>}
    {item.status === 'agendado' && <div className="actions">
      {admin && <button disabled={update.isPending} onClick={() => change('concluido')}>Concluir atendimento</button>}
      <button className="secondary" disabled={update.isPending} onClick={() => {
        if (window.confirm('Cancelar este agendamento?')) change('cancelado')
      }}>Cancelar</button>
    </div>}
    {!admin && item.status === 'concluido' && item.nota == null &&
      <button className="secondary" onClick={() => setReview(!review)}>{review ? 'Fechar avaliação' : 'Avaliar atendimento'}</button>}
    {review && item.nota == null && <form className="stack" onSubmit={submitReview}>
      <Field label="Nota"><select name="nota" defaultValue="5">
        {[5, 4, 3, 2, 1].map(nota => <option key={nota} value={nota}>{nota} de 5</option>)}
      </select></Field>
      <Field label="Comentário (opcional)"><textarea name="comentario" maxLength={500} rows={3} /></Field>
      <button disabled={update.isPending}>Enviar avaliação</button>
    </form>}
    {update.isPending && <Notice>Salvando…</Notice>}
    {update.isError && <Notice kind="error">{update.error.message}</Notice>}
    {update.isSuccess && <Notice kind="success">Alteração salva.</Notice>}
  </article>
}

export function Agenda({ admin }) {
  const [filter, setFilter] = useState('')
  const query = useQuery({ queryKey: ['agenda'], queryFn: () => api('/agendamentos') })
  const items = query.data?.filter(item => !filter || item.status === filter)
  return <>
    <PageTitle eyebrow="ATENDIMENTOS" title={admin ? 'Agenda do salão' : 'Minha agenda'}>
      {admin ? 'Acompanhe as reservas e atualize o status dos atendimentos.' : 'Consulte suas reservas e avalie os atendimentos concluídos.'}
    </PageTitle>
    <div className="toolbar">
      <Field label="Filtrar por status"><select value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="">Todos</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></Field>
      {!admin && <Link className="button" to="/agendar">Novo agendamento</Link>}
    </div>
    <QueryState queries={[query]}>
      <div className="stack">{items?.length ? items.map(item =>
        <Appointment key={item.id_agendamento} item={item} admin={admin} />
      ) : <Notice>Nenhum agendamento para este filtro.</Notice>}</div>
    </QueryState>
  </>
}
