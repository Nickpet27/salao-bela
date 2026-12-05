import mysql from 'mysql2/promise'

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_CA } = process.env
const host = DB_HOST || '127.0.0.1'
const production = process.env.NODE_ENV === 'production'
const railwayPrivate = host.endsWith('.railway.internal')
const localDevelopment = !production && ['127.0.0.1', 'localhost', '::1'].includes(host)

export const db = mysql.createPool({
  host,
  allowPublicKeyRetrieval: !DB_CA && (localDevelopment || railwayPrivate),
  port: Number(DB_PORT || 3306),
  user: DB_USER || 'salaobela',
  password: DB_PASSWORD,
  database: DB_NAME || 'salaobela',
  ssl: DB_CA || (production && !railwayPrivate)
  ? { ca: DB_CA?.replaceAll('\\n', '\n'), verifyIdentity: true }: undefined,
  dateStrings: true,
  connectionLimit: 8,
})

export async function transaction(work) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
