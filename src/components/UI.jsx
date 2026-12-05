export function Notice({ kind = 'info', children }) {
  if (!children) return null
  return <div className={'notice ' + kind} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function QueryState({ queries, children }) {
  const failed = queries.find(query => query.isError)
  if (failed) return <>
    <Notice kind="error">{failed.error.message}</Notice>
    <button className="secondary" onClick={() => failed.refetch()}>Tentar novamente</button>
  </>
  if (queries.some(query => query.isPending)) return <Notice>Carregando dados…</Notice>
  return children
}

export function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function PageTitle({ eyebrow, title, children }) {
  return <header className="page-title">
    <p className="eyebrow">{eyebrow}</p>
    <h1>{title}</h1>
    {children && <p>{children}</p>}
  </header>
}
