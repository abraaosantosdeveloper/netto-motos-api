import type { Knex } from 'knex'

// O jsonpath usa o operador @@ (sem "?"), porque o Knex trata "?" como parâmetro
export async function up(knex: Knex){
    await knex.schema.createTable('veiculo', (t) => {
        t.specificType('id', 'integer generated always as identity').primary()
        t.text('slug').notNullable().unique().checkRegex('^[a-z0-9]+(-[a-z0-9]+)*$', 'veiculo_slug_valido')
        t.text('categoria').notNullable().checkIn(['moto', 'bike_eletrica', 'carro'], 'veiculo_categoria_valida')
        t.text('marca').notNullable()
        t.text('modelo').notNullable()
        t.text('versao')
        t.smallint('ano').notNullable().checkBetween([1950, 2100], 'veiculo_ano_valido')
        t.integer('km').notNullable().defaultTo(0)
        t.integer('preco_centavos').notNullable().checkPositive('veiculo_preco_positivo')
        t.integer('preco_promocional_centavos')
        t.datetime('promocao_ate', { useTz: true, precision: 3 })
        t.jsonb('cores').notNullable()
        t.specificType('disponivel', 'boolean generated always as (cores @@ \'$[*].quantidade > 0\') stored')
        t.text('descricao')
        t.jsonb('ficha_tecnica').notNullable().defaultTo('{}')
        t.jsonb('fotos').notNullable().defaultTo('[]')
        t.datetime('criado_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))
        t.datetime('atualizado_em', { useTz: true, precision: 3 }).notNullable().defaultTo(knex.fn.now(3))

        t.check('?? >= 0', ['km'], 'veiculo_km_nao_negativo')
        t.check('jsonb_typeof(??) = \'array\'', ['fotos'], 'veiculo_fotos_eh_lista')
        t.check('jsonb_typeof(??) = \'object\'', ['ficha_tecnica'], 'veiculo_ficha_eh_objeto')
        t.check(
            'jsonb_typeof(??) = \'array\' and jsonb_array_length(??) >= 1 and not (?? @@ \'$[*].quantidade < 0\')',
            ['cores', 'cores', 'cores'],
            'veiculo_cores_validas'
        )
        t.check(
            '(?? is null) = (?? is null)',
            ['preco_promocional_centavos', 'promocao_ate'],
            'veiculo_promocao_completa'
        )
        t.check(
            '?? is null or (?? > 0 and ?? < ??)',
            ['preco_promocional_centavos', 'preco_promocional_centavos', 'preco_promocional_centavos', 'preco_centavos'],
            'veiculo_promocao_menor'
        )

        // Vitrine: só o que tem estoque. O predicate usa whereRaw porque um valor (true) viraria parâmetro, e CREATE INDEX não aceita parâmetros
        t.index(['categoria', 'preco_centavos'], 'veiculo_vitrine', { predicate: knex.whereRaw('??', ['disponivel']) })
        t.index(['marca'], 'veiculo_marca', { predicate: knex.whereRaw('??', ['disponivel']) })
        t.index(['promocao_ate'], 'veiculo_ofertas', { predicate: knex.whereRaw('??', ['disponivel']).whereNotNull('promocao_ate') })
    })
}

export async function down(knex: Knex){
    await knex.schema.dropTable('veiculo')
}
