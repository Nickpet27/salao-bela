import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate } from 'react-router-dom'
import { api } from '../api'
import { Field, Notice } from '../components/UI'

export function SignIn({ register = false, user }) {
  const cache = useQueryClient()
  const [created, setCreated] = useState(false)
  const action = useMutation({
    mutationFn: values => api(register ? '/cadastro' : '/entrar', { method: 'POST', body: values }),
    onSuccess: profile => {
      if (register) setCreated(true)
      else {
        cache.removeQueries({ predicate: query => query.queryKey[0] !== 'sessao' })
        cache.setQueryData(['sessao'], profile)
      }
    },
  })

  function submit(event) {
    event.preventDefault()
    action.mutate(Object.fromEntries(new FormData(event.currentTarget)))
  }

  if (user) return <Navigate to={user.perfil === 'admin' ? '/agenda' : '/agendar'} replace />
  return <main className="auth-layout">
    <section className="auth-brand">
      <span className="eyebrow">SALÃO BELA</span>
      <div>
        <p className="mark" aria-hidden="true">✦</p>
        <h1>Seu tempo de beleza.</h1>
        <p>Agende seu atendimento e acompanhe suas visitas em um só lugar.</p>
      </div>
    </section>
    <section className="auth-panel">
      <h2>{register ? 'Crie sua conta' : 'Entre na sua conta'}</h2>
      {created ? <>
        <Notice kind="success">Conta criada. Você já pode entrar.</Notice>
        <Link className="button" to="/entrar">Ir para o login</Link>
      </> : <form className="stack" onSubmit={submit}>
        {register && <Field label="Nome"><input name="nome" autoComplete="name" required maxLength={100} /></Field>}
        <Field label="E-mail"><input name="email" type="email" autoComplete="email" required maxLength={254} /></Field>
        <Field label="Senha"><input name="senha" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 10 : undefined} maxLength={128} /></Field>
        {register && <small>Use pelo menos 10 caracteres.</small>}
        {action.isError && <Notice kind="error">{action.error.message}</Notice>}
        <button disabled={action.isPending}>{action.isPending ? 'Aguarde…' : register ? 'Criar conta' : 'Entrar'}</button>
      </form>}
      {!created && <p className="auth-switch">
        {register ? 'Já tem conta? ' : 'Primeira visita? '}
        <Link to={register ? '/entrar' : '/cadastro'}>{register ? 'Entrar' : 'Criar conta'}</Link>
      </p>}
    </section>
  </main>
}
