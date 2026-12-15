import { db } from '../../src/db/knex.js'

// O CASCADE apaga também as linhas que dependem destas, então a ordem não importa
const TABELAS = ['veiculo_acesso', 'sessao', 'veiculo', 'admin']

export async function limparBanco() {
    await db.raw('TRUNCATE ?? RESTART IDENTITY CASCADE', [TABELAS])
}

export async function fecharBanco() {
    await db.destroy()
}
