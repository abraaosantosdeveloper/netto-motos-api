import type { Knex } from 'knex'

// Cada cor passa a ter id, hex e fotos próprias: [{ id, nome, hex, quantidade, fotos: [{ url, public_id }] }].
// A coluna fotos do veículo sai; as fotos que já existiam vão para todas as cores do anúncio.
// No CHECK, o "?" do filtro do jsonpath vai escapado (\\?), senão o Knex o trata como parâmetro (doc do Knex: Raw).
export async function up(knex: Knex){
    await knex('veiculo').update({
        cores: knex.raw(`(
            select jsonb_agg(cor || jsonb_build_object('id', gen_random_uuid(), 'hex', '#808080', 'fotos', fotos))
            from jsonb_array_elements(cores) as cor
        )`),
    })

    await knex.schema.alterTable('veiculo', (t) => {
        t.dropColumn('fotos')
    })

    // NOT VALID: vale para toda escrita nova; anúncios antigos sem foto continuam no banco até serem editados
    await knex.schema.raw(`
        alter table veiculo add constraint veiculo_cor_com_foto
        check (not jsonb_path_exists(cores, '$[*] \\? (!(@.fotos.size() >= 1))')) not valid
    `)
}

export async function down(knex: Knex){
    await knex.schema.raw('alter table veiculo drop constraint veiculo_cor_com_foto')

    await knex.schema.alterTable('veiculo', (t) => {
        t.jsonb('fotos').notNullable().defaultTo('[]')
        // Sem "??": no alterTable o Knex não troca o identificador e gera SQL inválido
        t.check('jsonb_typeof(fotos) = \'array\'', [], 'veiculo_fotos_eh_lista')
    })

    await knex('veiculo').update({
        fotos: knex.raw(`(
            select coalesce(jsonb_agg(distinct foto), '[]')
            from jsonb_path_query(cores, '$[*].fotos[*]') as foto
        )`),
        cores: knex.raw(`(
            select jsonb_agg(cor - 'id' - 'hex' - 'fotos')
            from jsonb_array_elements(cores) as cor
        )`),
    })
}
