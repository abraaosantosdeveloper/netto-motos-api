import type { Knex } from 'knex'

// 19/12 (pedido do Abraão): moto usada mostra a condição (seminova ou usada) junto do km.
// As outras categorias ficam com null; a API exige a condição só em moto_usada
export async function up(knex: Knex){
    await knex.schema.alterTable('veiculo', (t) => {
        t.text('condicao').nullable().checkIn(['seminova', 'usada'], 'veiculo_condicao_valida')
    })
}

export async function down(knex: Knex){
    await knex.schema.alterTable('veiculo', (t) => {
        t.dropChecks(['veiculo_condicao_valida'])
        t.dropColumn('condicao')
    })
}
