import type { FastifyPluginAsync } from 'fastify'
import { exigirSessao } from '../admin/admin-hooks.js'
import * as servico from './veiculo-admin-servico.js'
import * as schemas from './veiculo-schemas.js'
import type {
    AlteracaoCor,
    EdicaoVeiculo,
    EntradaAssinatura,
    EntradaCor,
    EntradaPromocao,
    EntradaVeiculo,
    Paginacao,
    ParamsCor,
    ParamsId,
} from './veiculo-schemas.js'

// CRUD do painel. Registrado em construirApp com { prefix: '/api/admin/veiculos' }.
// O hook vale só dentro deste plugin (encapsulamento do Fastify): toda rota aqui exige sessão
export const veiculoAdminRotas: FastifyPluginAsync = async (app) => {
    app.addHook('onRequest', exigirSessao)

    // ---------- Veículo ----------

    app.get<{ Querystring: Paginacao }>('/', { schema: schemas.schemaListar }, async (request) => {
        return servico.listarVeiculosDoPainel(request.query)
    })

    app.get<{ Params: ParamsId }>('/:id', { schema: schemas.schemaBuscar }, async (request) => {
        return servico.buscarVeiculo(request.params.id)
    })

    app.post<{ Body: EntradaVeiculo }>('/', { schema: schemas.schemaCadastrar }, async (request, reply) => {
        return reply.code(201).send(await servico.cadastrarVeiculo(request.body))
    })

    app.put<{ Params: ParamsId, Body: EdicaoVeiculo }>('/:id', { schema: schemas.schemaEditar }, async (request) => {
        return servico.editarVeiculo(request.params.id, request.body)
    })

    app.delete<{ Params: ParamsId }>('/:id', { schema: schemas.schemaExcluir }, async (request, reply) => {
        await servico.excluirVeiculo(request.params.id)
        return reply.code(204).send()
    })

    // ---------- Promoção ----------

    app.put<{ Params: ParamsId, Body: EntradaPromocao }>('/:id/promocao', { schema: schemas.schemaPromocao }, async (request) => {
        return servico.definirPromocao(request.params.id, request.body, new Date())
    })

    app.delete<{ Params: ParamsId }>('/:id/promocao', { schema: schemas.schemaRemoverPromocao }, async (request) => {
        return servico.removerPromocao(request.params.id)
    })

    // ---------- Fotos: assinatura do upload (antes de o anúncio ou a cor existirem) ----------

    app.post<{ Body: EntradaAssinatura }>('/fotos/assinatura', { schema: schemas.schemaAssinatura }, async (request) => {
        return servico.assinarUploadDeFoto(request.body.categoria)
    })

    // ---------- Cores ----------

    app.post<{ Params: ParamsId, Body: EntradaCor }>('/:id/cores', { schema: schemas.schemaAdicionarCor }, async (request, reply) => {
        return reply.code(201).send(await servico.adicionarCor(request.params.id, request.body))
    })

    app.patch<{ Params: ParamsCor, Body: AlteracaoCor }>('/:id/cores/:corId', { schema: schemas.schemaAlterarCor }, async (request) => {
        return servico.alterarCor(request.params.id, request.params.corId, request.body)
    })

    app.delete<{ Params: ParamsCor }>('/:id/cores/:corId', { schema: schemas.schemaRemoverCor }, async (request) => {
        return servico.removerCor(request.params.id, request.params.corId)
    })

    // ---------- Fotos de uma cor ----------

    app.post<{ Params: ParamsCor, Body: { publicId: string } }>('/:id/cores/:corId/fotos', { schema: schemas.schemaAdicionarFoto }, async (request, reply) => {
        const { id, corId } = request.params
        return reply.code(201).send(await servico.adicionarFotoNaCor(id, corId, request.body.publicId))
    })

    app.put<{ Params: ParamsCor, Body: { publicIds: string[] } }>('/:id/cores/:corId/fotos', { schema: schemas.schemaOrdenarFotos }, async (request) => {
        return servico.ordenarFotosDaCor(request.params.id, request.params.corId, request.body.publicIds)
    })

    app.delete<{ Params: ParamsCor, Querystring: { publicId: string } }>('/:id/cores/:corId/fotos', { schema: schemas.schemaRemoverFoto }, async (request) => {
        return servico.removerFotoDaCor(request.params.id, request.params.corId, request.query.publicId)
    })
}
