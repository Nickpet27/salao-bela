import express from 'express'
import { fileURLToPath } from 'node:url'
import { rateLimit } from 'express-rate-limit'
import { agenda } from './agenda.js'
import { authenticated, createUser, HttpError, identify, login, logout } from './auth.js'
import { catalog } from './catalog.js'
import { db } from './db.js'

const app = express()
const api = express.Router()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)

api.use(express.json({ limit: '16kb' }))
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) {
    throw new HttpError(415, 'Envie os dados como JSON.')
  }
  if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    throw new HttpError(400, 'Envie um objeto JSON válido.')
  }
  req.body ??= {}
  next()
})
const authLimit = rateLimit({
  windowMs: 60_000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false,
  message: { message: 'Muitas tentativas. Aguarde um minuto.' },
})

api.get('/saude', async (_req, res) => {
  await db.query('SELECT 1')
  res.json({ status: 'ok' })
})
api.post('/cadastro', authLimit, async (req, res) => {
  await createUser(req.body)
  res.status(201).json({ message: 'Conta criada. Agora você pode entrar.' })
})
api.post('/entrar', authLimit, login)
api.post('/sair', logout)
api.use(identify)
api.get('/sessao', (req, res) => res.json(req.user ?? null))
api.use(authenticated)
api.use(catalog)
api.use('/agendamentos', agenda)
api.use((_req, _res, next) => next(new HttpError(404, 'Recurso não encontrado.')))
app.use('/api', api)

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
app.use(express.static(dist))
app.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }))

app.use((error, _req, res, _next) => {
  let status = error.status ?? 500
  let message = status >= 500 ? 'O serviço está indisponível. Tente de novo em instantes.' : error.message
  if (error.code === 'ER_DUP_ENTRY') {
    status = 409
    message = 'Já existe um registro com esses dados.'
  }
  if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    status = 409
    message = 'Este item tem agendamentos vinculados. Desative-o para preservar o histórico.'
  }
  if (status >= 500) console.error(error.code ?? error.name)
  res.status(status).json({ message })
})

app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Salão Bela disponível.'))
