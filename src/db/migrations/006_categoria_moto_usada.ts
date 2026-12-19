import type { Knex } from 'knex'

// Nova categoria: moto usada. O CHECK da categoria é recriado com a lista nova (não dá para alterar um CHECK no lugar).
// DDL não aceita parâmetros, por isso a lista entra literal: são constantes daqui, nunca entrada de usuário
const CATEGORIAS_ANTES = ['moto', 'bike_eletrica', 'carro']
const CATEGORIAS_DEPOIS = ['moto', 'moto_usada', 'bike_eletrica', 'carro']

const listaSql = (categorias: string[]) => categorias.map((categoria) => `'${categoria}'`).join(', ')

async function trocarCheckDaCategoria(knex: Knex, categorias: string[]){
    await knex.schema.raw(`
        alter table veiculo
            drop constraint veiculo_categoria_valida,
            add constraint veiculo_categoria_valida check (categoria in (${listaSql(categorias)}))
    `)
}

export async function up(knex: Knex){
    await trocarCheckDaCategoria(knex, CATEGORIAS_DEPOIS)
}

// Volta só se não houver moto usada cadastrada: o CHECK antigo recusaria essas linhas
export async function down(knex: Knex){
    await trocarCheckDaCategoria(knex, CATEGORIAS_ANTES)
}
