import knex from 'knex'
import configuracao from './knexfile.js'

const paraSnakeCase = (nome: string) => nome.replace(/[A-Z]/g, (letra) => `_${letra.toLowerCase()}`)

const paraCamelCase = (nome: string) => nome.replace(/_([a-z0-9])/g, (_, letra: string) => letra.toUpperCase())

const ehLinha = (valor: unknown): valor is Record<string, unknown> =>
    typeof valor === 'object' && valor !== null && !(valor instanceof Date)

const linhaEmCamelCase = (linha: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(linha).map(([coluna, valor]) => [paraCamelCase(coluna), valor]))

const converterResultado = (resultado: unknown) => ehLinha(resultado) ? linhaEmCamelCase(resultado) : resultado

// O código usa camelCase e o banco snake_case; a conversão acontece só aqui
// (doc do Knex: wrapIdentifier e postProcessResponse). Só a aplicação usa esses ganchos:
// as migrations rodam com a configuração pura do knexfile, porque o Knex lê as próprias tabelas em snake_case.
export const db = knex({
    ...configuracao,
    wrapIdentifier: (valor, implementacaoOriginal) => implementacaoOriginal(paraSnakeCase(valor)),
    postProcessResponse: (resultado) => Array.isArray(resultado) ? resultado.map(converterResultado) : converterResultado(resultado),
})
