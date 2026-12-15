import type { Knex } from 'knex'
import { env } from '../config.js'

// Usado pela CLI do Knex (migrate/seed) e pela conexão da aplicação (knex.ts)
const configuracao: Knex.Config = {
    client: 'pg',
    connection: env.DB_URL,
    pool: { min: 0, max: 5 },
    migrations: {
        directory: './migrations',
        extension: 'ts',
    },
    seeds: {
        directory: './seeds',
        extension: 'ts',
    },
}

export default configuracao
