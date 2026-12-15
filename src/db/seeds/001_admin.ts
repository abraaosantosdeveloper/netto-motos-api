import type { Knex } from 'knex'
import { lerAdminInicial } from '../../config.js'
import { gerarHashSenha } from '../../modules/admin/senha.js'

// Seed do Knex (npm run db:seed). Cria o admin a partir de ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA.
// Rodar de novo não duplica nem troca a senha: se o e-mail já existe, o insert é ignorado.
export async function seed(knex: Knex) {
    const adminInicial = lerAdminInicial()

    await knex('admin')
        .insert({
            nome: adminInicial.ADMIN_NOME,
            email: adminInicial.ADMIN_EMAIL.toLowerCase(),
            senha_hash: await gerarHashSenha(adminInicial.ADMIN_SENHA),
        })
        .onConflict('email')
        .ignore()
}
