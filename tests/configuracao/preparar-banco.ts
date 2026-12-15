import path from 'node:path'
import knex from 'knex'
import { AMBIENTE_DE_TESTE } from './ambiente.js'

// O globalSetup roda fora dos workers e não recebe o test.env (doc do Vitest), por isso aplica o ambiente aqui
Object.assign(process.env, AMBIENTE_DE_TESTE)

const PASTA_DAS_MIGRATIONS = path.join(import.meta.dirname, '..', '..', 'src', 'db', 'migrations')

function nomeDoBanco(url: string) {
    return new URL(url).pathname.slice(1)
}

function urlDoServidor(url: string) {
    const servidor = new URL(url)
    servidor.pathname = '/postgres'
    return servidor.toString()
}

async function criarBancoSeNaoExistir(url: string) {
    const servidor = knex({ client: 'pg', connection: urlDoServidor(url) })

    try {
        const existente = await servidor('pg_database').where({ datname: nomeDoBanco(url) }).first()
        if (!existente) await servidor.raw('CREATE DATABASE ??', [nomeDoBanco(url)])
    } finally {
        await servidor.destroy()
    }
}

export async function setup() {
    // Importado só depois do Object.assign, porque o config.ts valida o process.env ao ser carregado
    const { default: configuracao } = await import('../../src/db/knexfile.js')
    const url = String(configuracao.connection)

    if (!nomeDoBanco(url).endsWith('_teste')) throw new Error('Os testes só rodam num banco cujo nome termina em _teste')

    await criarBancoSeNaoExistir(url)

    // Migrations com a configuração pura do knexfile (sem a conversão camelCase do db da aplicação)
    const banco = knex({ ...configuracao, migrations: { ...configuracao.migrations, directory: PASTA_DAS_MIGRATIONS } })

    try {
        await banco.migrate.latest()
    } finally {
        await banco.destroy()
    }
}
