import type { Knex } from 'knex'

// Uma linha por login. O cookie leva o token; aqui fica só o hash
export async function up(knex: Knex){
    await knex.schema.createTable('sessao', (t) => {
        t.text('token_hash').primary()
        t.integer('admin_id').notNullable().references('id').inTable('admin').onDelete('CASCADE')
        t.datetime('criada_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))
        t.datetime('visto_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))
        t.datetime('expira_em', { useTz: true, precision: 3 }).notNullable()

        t.index(['expira_em'], 'sessao_expira_em')
    })
}

export async function down(knex: Knex){
    await knex.schema.dropTable('sessao')
}
