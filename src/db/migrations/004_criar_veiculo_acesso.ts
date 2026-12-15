import type { Knex } from 'knex'

// Contador interno de "Mais procurados": 1 linha por visitante, por veículo e por dia
export async function up(knex: Knex){
    await knex.schema.createTable('veiculo_acesso', (t) => {
        t.integer('veiculo_id').notNullable().references('id').inTable('veiculo').onDelete('CASCADE')
        t.date('dia').notNullable().defaultTo(knex.raw('current_date'))
        t.text('visitante_hash').notNullable()

        t.primary(['veiculo_id', 'dia', 'visitante_hash'])
        t.index(['dia'], 'veiculo_acesso_dia')
    })
}

export async function down(knex: Knex){
    await knex.schema.dropTable('veiculo_acesso')
}
