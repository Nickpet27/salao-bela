import { createHash, randomBytes, scrypt as callbackScrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { db, transaction } from './db.js'

const scrypt = promisify(callbackScrypt)
const cookieName = 'salaobela_session'
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' }
const digest = token => createHash('sha256').update(token).digest('hex')
const tokenFrom = req => req.headers.cookie?.match(/(?:^|;\s*)salaobela_session=([a-f0-9]{64})(?:;|$)/)?.[1]

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export async function createUser({ nome, email, senha }, perfil = 'usuario') {
  nome = typeof nome === 'string' ? nome.trim() : ''
  email = typeof email === 'string' ? email.trim().toLowerCase() : ''
  if (!nome || nome.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Informe um nome e e-mail válidos.')
  }
  if (typeof senha !== 'string' || senha.length < 10 || senha.length > 128) {
    throw new HttpError(400, 'Use uma senha de 10 a 128 caracteres.')
  }
  const salt = randomBytes(16).toString('hex')
  const hash = (await scrypt(senha, salt, 64)).toString('hex')
  return transaction(async connection => {
    const [result] = await connection.execute('INSERT INTO usuarios (email, senha_hash) VALUES (?, ?)', [email, salt + ':' + hash])
    await connection.execute('INSERT INTO perfis (user_id, nome, perfil) VALUES (?, ?, ?)', [result.insertId, nome, perfil])
  })
}

export async function login(req, res) {
  const { email, senha } = req.body
  if (typeof email !== 'string' || typeof senha !== 'string' || email.length > 254 || senha.length > 128) {
    throw new HttpError(400, 'Informe seu e-mail e senha.')
  }
  const [rows] = await db.execute(
    'SELECT u.user_id, u.senha_hash, p.nome, p.perfil FROM usuarios u JOIN perfis p USING (user_id) WHERE u.email = ?',
    [email.trim().toLowerCase()],
  )
  const user = rows[0]
  const [salt, hash] = user?.senha_hash.split(':') ?? ['00000000000000000000000000000000', '0'.repeat(128)]
  const received = await scrypt(senha, salt, 64)
  if (!timingSafeEqual(received, Buffer.from(hash, 'hex')) || !user) {
    throw new HttpError(401, 'E-mail ou senha inválidos.')
  }
  await revokeSession(req)
  const token = randomBytes(32).toString('hex')
  await db.execute('INSERT INTO sessoes VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 8 HOUR)', [digest(token), user.user_id])
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 })
  res.json({ user_id: user.user_id, nome: user.nome, perfil: user.perfil })
}

async function revokeSession(req) {
  const token = tokenFrom(req)
  if (token) await db.execute('DELETE FROM sessoes WHERE token_hash = ?', [digest(token)])
}

export async function logout(req, res) {
  await revokeSession(req)
  res.clearCookie(cookieName, cookieOptions).status(204).end()
}

export async function identify(req, _res, next) {
  const token = tokenFrom(req)
  if (token) {
    const [rows] = await db.execute(
      'SELECT p.user_id, p.nome, p.perfil FROM sessoes s JOIN perfis p USING (user_id) WHERE token_hash = ? AND expira_em > UTC_TIMESTAMP()',
      [digest(token)],
    )
    req.user = rows[0]
  }
  next()
}

export function authenticated(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Entre na sua conta para continuar.')
  next()
}

export function role(perfil) {
  return (req, _res, next) => {
    if (req.user?.perfil !== perfil) throw new HttpError(403, 'Seu perfil não tem acesso a esta operação.')
    next()
  }
}
