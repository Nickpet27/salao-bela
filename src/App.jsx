import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import { api } from './api'
import { Notice, QueryState } from './components/UI'
import { Agenda } from './pages/Agenda'
import { Booking } from './pages/Booking'
import { Catalog } from './pages/Catalog'
import { SignIn } from './pages/SignIn'

function RequireAccess({ user, role }) {
  if (!user) return <Navigate to="/entrar" replace />
  if (role && user.perfil !== role) return <Navigate to="/agenda" replace />
  return <Outlet />
}

function Layout({ user }) {
  const cache = useQueryClient()
  const admin = user.perfil === 'admin'
  const logout = useMutation({
    mutationFn: () => api('/sair', { method: 'POST' }),
    onSuccess: () => {
      cache.removeQueries({ predicate: query => query.queryKey[0] !== 'sessao' })
      cache.setQueryData(['sessao'], null)
    },
  })
  return <>
    <header className="top">
      <div className="top-inner">
        <NavLink className="wordmark" to={admin ? '/agenda' : '/agendar'}><span aria-hidden="true">✦</span> Salão Bela</NavLink>
        <nav aria-label="Navegação principal">
          {!admin && <NavLink to="/agendar">Agendar</NavLink>}
          <NavLink to="/agenda">{admin ? 'Agenda' : 'Minha agenda'}</NavLink>
          {admin && <>
            <NavLink to="/servicos">Serviços</NavLink>
            <NavLink to="/profissionais">Profissionais</NavLink>
          </>}
        </nav>
        <div className="account">
          <span>{user.nome}<small>{admin ? 'Administrador' : 'Cliente'}</small></span>
          <button className="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>{logout.isPending ? 'Saindo…' : 'Sair'}</button>
        </div>
      </div>
    </header>
    <main className="container">
      {logout.isError && <Notice kind="error">{logout.error.message}</Notice>}
      <Outlet />
    </main>
  </>
}

export default function App() {
  const session = useQuery({ queryKey: ['sessao'], queryFn: () => api('/sessao') })
  const user = session.data
  const home = user ? (user.perfil === 'admin' ? '/agenda' : '/agendar') : '/entrar'
  return <QueryState queries={[session]}>
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/entrar" element={<SignIn key="entrar" user={user} />} />
      <Route path="/cadastro" element={<SignIn key="cadastro" user={user} register />} />
      <Route element={<RequireAccess user={user} />}>
        <Route element={user && <Layout user={user} />}>
          <Route path="/agenda" element={<Agenda admin={user?.perfil === 'admin'} />} />
          <Route element={<RequireAccess user={user} role="usuario" />}>
            <Route path="/agendar" element={<Booking />} />
          </Route>
          <Route element={<RequireAccess user={user} role="admin" />}>
            <Route path="/servicos" element={<Catalog key="servicos" resource="servicos" />} />
            <Route path="/profissionais" element={<Catalog key="profissionais" resource="profissionais" />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  </QueryState>
}
