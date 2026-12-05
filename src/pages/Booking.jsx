import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { api, money, today } from '../api'
import { Field, Notice, PageTitle, QueryState } from '../components/UI'

const times = Array.from({ length: 36 }, (_, i) => {
  const hour = String(9 + Math.floor(i / 4)).padStart(2, '0')
  return hour + ':' + String((i % 4) * 15).padStart(2, '0')
})

export function Booking() {
  const cache = useQueryClient()
  const [serviceId, setServiceId] = useState(null)
  const services = useQuery({ queryKey: ['servicos'], queryFn: () => api('/servicos') })
  const team = useQuery({ queryKey: ['profissionais'], queryFn: () => api('/profissionais') })
  const save = useMutation({
    mutationFn: body => api('/agendamentos', { method: 'POST', body }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['agenda'] }),
  })

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    save.mutate({ ...data, id_servico: serviceId, id_profissional: Number(data.id_profissional) })
  }

  return <>
    <PageTitle eyebrow="RESERVAS" title="Agende seu atendimento">Escolha um serviço, um profissional e o melhor horário para você.</PageTitle>
    <QueryState queries={[services, team]}>
      {services.data && team.data && (services.data.length && team.data.length ? <>
        <h2 className="section-heading">Serviços</h2>
        <div className="service-grid">
          {services.data.map(service => <button key={service.id_servico} type="button"
            className={'service-card ' + (serviceId === service.id_servico ? 'selected' : '')}
            aria-pressed={serviceId === service.id_servico} disabled={save.isPending}
            onClick={() => { setServiceId(service.id_servico); save.reset() }}>
            <span className="service-icon" aria-hidden="true">✦</span>
            <strong>{service.nome}</strong>
            <span>{service.descricao}</span>
            <span className="service-meta">{money(service.preco)} <small>{service.duracao} min</small></span>
          </button>)}
        </div>
        <form className="panel stack" onSubmit={submit} onChange={() => { if (!save.isPending) save.reset() }}>
          <h2>Profissional e horário</h2>
          <div className="form-grid">
            <Field label="Profissional"><select name="id_profissional" defaultValue="" required>
              <option value="" disabled>Selecione</option>
              {team.data.map(person => <option key={person.id_profissional} value={person.id_profissional}>
                {person.nome} · {person.especialidade}
              </option>)}
            </select></Field>
            <Field label="Data"><input name="data_agendamento" type="date" min={today()} required /></Field>
            <Field label="Horário (Brasília)"><select name="horario" defaultValue="" required>
              <option value="" disabled>Selecione</option>
              {times.map(time => <option key={time}>{time}</option>)}
            </select></Field>
          </div>
          {save.isError && <Notice kind="error">{save.error.message}</Notice>}
          {save.isSuccess && <Notice kind="success">Atendimento agendado. <Link to="/agenda">Ver minha agenda</Link></Notice>}
          <button disabled={!serviceId || save.isPending || save.isSuccess}>{save.isPending ? 'Agendando…' : 'Confirmar agendamento'}</button>
        </form>
      </> : <Notice>O catálogo ainda não está disponível. Volte quando houver serviços e profissionais ativos.</Notice>)}
    </QueryState>
  </>
}
