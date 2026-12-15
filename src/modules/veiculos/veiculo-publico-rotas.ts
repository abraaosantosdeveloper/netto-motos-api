import type { FastifyInstance } from 'fastify'
import { contarAcessoDoDia } from '../acessos/acesso-servico.js'
import {
    schemaCoresDoCatalogo,
    schemaDetalhe,
    schemaErro,
    schemaFiltroDeCores,
    schemaFiltrosDaVitrine,
    schemaInicio,
    schemaPaginaDaVitrine,
    schemaParametroSlug,
    schemaSaude,
} from './veiculo-publico-schemas.js'
import { buscarDetalhePublico, listarCoresDoCatalogo, listarVitrinePublica, montarInicio } from './veiculo-publico-servico.js'
import type { Categoria } from './categorias.js'
import type { FiltrosDaVitrine } from './veiculo-publico-servico.js'

type ParametroSlug = { slug: string }

const ACESSOS_POR_MINUTO_POR_IP = 30

export async function rotasPublicasDeVeiculos(app: FastifyInstance) {
    app.get('/saude', { schema: { response: { 200: schemaSaude } } }, async () => {
        return { status: 'ok' }
    })

    app.get('/inicio', { schema: { response: { 200: schemaInicio } } }, async () => {
        return montarInicio(new Date())
    })

    app.get<{ Querystring: FiltrosDaVitrine }>('/veiculos', {
        schema: { querystring: schemaFiltrosDaVitrine, response: { 200: schemaPaginaDaVitrine } },
    }, async (request) => {
        return listarVitrinePublica(request.query, new Date())
    })

    app.get<{ Querystring: { categoria?: Categoria } }>('/cores', {
        schema: { querystring: schemaFiltroDeCores, response: { 200: schemaCoresDoCatalogo } },
    }, async (request) => {
        return listarCoresDoCatalogo(request.query.categoria)
    })

    app.get<{ Params: ParametroSlug }>('/veiculos/:slug', {
        schema: { params: schemaParametroSlug, response: { 200: schemaDetalhe, 404: schemaErro } },
    }, async (request, reply) => {
        const detalhe = await buscarDetalhePublico(request.params.slug, new Date())

        if (!detalhe) return reply.code(404).send({ mensagem: 'Veículo não encontrado' })

        return detalhe
    })

    // Responde 204 mesmo quando o veículo não existe, para não servir de teste de slug
    app.post<{ Params: ParametroSlug }>('/veiculos/:slug/acesso', {
        schema: { params: schemaParametroSlug },
        config: { rateLimit: { max: ACESSOS_POR_MINUTO_POR_IP, timeWindow: '1 minute' } },
    }, async (request, reply) => {
        await contarAcessoDoDia({
            slug: request.params.slug,
            ip: request.ip,
            userAgent: request.headers['user-agent'] ?? '',
            agora: new Date(),
        })

        return reply.code(204).send()
    })
}
