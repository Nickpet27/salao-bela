import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, money } from '../api'
import { Field, Notice, PageTitle, QueryState } from '../components/UI'

const resources = {
  servicos: {
    title: 'Serviços', singular: 'serviço', id: 'id_servico',
    fields: [
      { name: 'nome', label: 'Nome', maxLength: 100 },
      { name: 'descricao', label: 'Descrição', maxLength: 400 },
      { name: 'preco', label: 'Preço (R$)', type: 'number', min: 0, max: 9999999.99, step: '0.01' },
      { name: 'duracao', label: 'Duração (min)', type: 'number', min: 15, max: 480 },
    ],
  },
  profissionais: {
    title: 'Profissionais', singular: 'profissional', id: 'id_profissional',
    fields: [
      { name: 'nome', label: 'Nome', maxLength: 100 },
      { name: 'especialidade', label: 'Especialidade', maxLength: 100 },
      { name: 'telefone', label: 'Telefone', type: 'tel', maxLength: 30 },
    ],
  },
}

export function Catalog({ resource }) {
  const config = resources[resource]
  const cache = useQueryClient()
  const [editing, setEditing] = useState(null)
  const [message, setMessage] = useState('')
  const query = useQuery({ queryKey: [resource], queryFn: () => api('/' + resource) })
  const action = useMutation({
    mutationFn: ({ id, method, body }) => api('/' + resource + (id ? '/' + id : ''), { method, body }),
    onMutate: () => setMessage(''),
    onSuccess: async (_data, { method }) => {
      setEditing(null)
      setMessage(method === 'DELETE' ? 'Item excluído.' : 'Alterações salvas.')
      await cache.invalidateQueries({ queryKey: [resource] })
      await cache.invalidateQueries({ queryKey: ['agenda'] })
    },
  })

  function start(item) {
    action.reset()
    setMessage('')
    setEditing(item)
  }

  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = { ativo: form.has('ativo') }
    for (const field of config.fields) {
      const value = form.get(field.name)
      body[field.name] = field.type === 'number' ? Number(value) : value
    }
    const id = editing[config.id]
    action.mutate({ id, method: id ? 'PUT' : 'POST', body })
  }

  return <>
    <PageTitle eyebrow="ADMINISTRAÇÃO" title={config.title}>Gerencie os itens disponíveis para agendamento.</PageTitle>
    <div className="toolbar">
      <button onClick={() => start({ ativo: true })} disabled={action.isPending}>Adicionar {config.singular}</button>
    </div>
    <Notice kind="success">{message}</Notice>
    {action.isPending && <Notice>Salvando…</Notice>}
    {action.isError && <Notice kind="error">{action.error.message}</Notice>}
    {editing && <form className="panel stack" key={editing[config.id] ?? 'novo'} onSubmit={submit}>
      <h2>{editing[config.id] ? 'Editar' : 'Adicionar'} {config.singular}</h2>
      <div className="form-grid">
        {config.fields.map(({ label, ...field }) =>
          <Field key={field.name} label={label}>
            <input {...field} required defaultValue={editing[field.name] ?? ''} />
          </Field>
        )}
      </div>
      <label className="check"><input name="ativo" type="checkbox" defaultChecked={Boolean(editing.ativo)} /> Ativo no catálogo</label>
      <div className="actions">
        <button disabled={action.isPending}>Salvar</button>
        <button type="button" className="secondary" disabled={action.isPending} onClick={() => start(null)}>Fechar</button>
      </div>
    </form>}
    <QueryState queries={[query]}>
      <div className="stack">
        {query.data?.length ? query.data.map(item => <article key={item[config.id]} className="panel catalog-row">
          <div>
            <h2>{item.nome}</h2>
            <p>{resource === 'servicos' ? money(item.preco) + ' · ' + item.duracao + ' min · ' + item.descricao : item.especialidade + ' · ' + item.telefone}</p>
            <span className={'badge ' + (item.ativo ? 'concluido' : 'cancelado')}>{item.ativo ? 'Ativo' : 'Inativo'}</span>
          </div>
          <div className="actions">
            <button className="secondary" onClick={() => start(item)} disabled={action.isPending}>Editar</button>
            <button className="secondary" disabled={action.isPending} onClick={() => {
              if (window.confirm('Excluir ' + item.nome + '?')) action.mutate({ id: item[config.id], method: 'DELETE' })
            }}>Excluir</button>
          </div>
        </article>) : <Notice>Nenhum item cadastrado.</Notice>}
      </div>
    </QueryState>
  </>
}
