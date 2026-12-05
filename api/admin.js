import { createUser } from './auth.js'
import { db } from './db.js'

try {
  await createUser({
    nome: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    senha: process.env.ADMIN_PASSWORD,
  }, 'admin')
  console.log('Administrador criado. Remova ADMIN_PASSWORD do ambiente após usar.')
} catch (error) {
  console.error(error.code === 'ER_DUP_ENTRY' ? 'Este e-mail já está em uso.' : error.message)
  process.exitCode = 1
} finally {
  await db.end()
}
