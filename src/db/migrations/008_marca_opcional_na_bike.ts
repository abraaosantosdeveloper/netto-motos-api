import type { Knex } from 'knex'

// 21/12 (pedido do Abraão): bike elétrica pode ficar sem marca (null). As outras categorias continuam exigindo
export async function up(knex: Knex){
    await knex.schema.raw(`
        alter table veiculo
            alter column marca drop not null,
            add constraint veiculo_marca_obrigatoria check (marca is not null or categoria = 'bike_eletrica')
    `)
}

// Volta só se não houver bike sem marca cadastrada: o NOT NULL antigo recusaria essas linhas
export async function down(knex: Knex){
    await knex.schema.raw(`
        alter table veiculo
            drop constraint veiculo_marca_obrigatoria,
            alter column marca set not null
    `)
}
