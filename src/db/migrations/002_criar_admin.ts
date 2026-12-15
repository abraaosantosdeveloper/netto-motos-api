import type { Knex } from 'knex'

export async function up(knex: Knex){
    await knex.schema.createTable('admin', (t) => {
        t.specificType('id', 'integer generated always as identity').primary()
        t.text('nome').notNullable()
        t.text('email').notNullable().unique()
        t.text('senha_hash').notNullable()
        t.integer('tentativas_falhas').notNullable().defaultTo(0)
        t.datetime('bloqueado_ate', { useTz: true, precision: 3 })
        t.datetime('ultimo_login_em', { useTz: true, precision: 3 })
        t.datetime('validado_em', { useTz: true, precision: 3 })
        t.text('codigo_hash')
        t.datetime('codigo_expira_em', { useTz: true, precision: 3 })
        t.datetime('senha_alterada_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))
        t.datetime('criado_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))
        t.datetime('atualizado_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))

        t.check('length(trim(??)) between 1 and 100', ['nome'], 'admin_nome_valido')
        t.check('?? = lower(??) and ?? like \'%_@_%\'', ['email', 'email', 'email'], 'admin_email_valido')
        t.check('?? >= 0', ['tentativas_falhas'], 'admin_tentativas_nao_negativas')
        t.check('(?? is null) = (?? is null)', ['codigo_hash', 'codigo_expira_em'], 'admin_codigo_completo')
    })
}

export async function down(knex: Knex){
    await knex.schema.dropTable('admin')
}
