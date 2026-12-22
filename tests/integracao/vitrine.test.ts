import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { construirApp } from '../../src/aplicacao.js'
import { db } from '../../src/db/knex.js'
import { fecharBanco, limparBanco } from '../apoio/banco.js'
import { EDICAO_MOTO_USADA, cor, criarVeiculo } from '../apoio/fabricas.js'

const AMANHA = new Date(Date.now() + 24 * 60 * 60 * 1000)
const ONTEM = new Date(Date.now() - 24 * 60 * 60 * 1000)

let app: FastifyInstance

// Doc de testes do Fastify: um app novo por teste, fechado no fim, sem subir servidor (inject)
beforeEach(async () => {
    await limparBanco()
    app = await construirApp()
})
afterEach(() => app.close())
afterAll(fecharBanco)

describe('GET /api/saude', () => {
    it('responde que a API está no ar', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/api/saude' })

        expect(resposta.statusCode).toBe(200)
        expect(resposta.json()).toEqual({ status: 'ok' })
    })
})

describe('GET /api/veiculos', () => {
    it('lista só os anúncios com estoque', async () => {
        await criarVeiculo()
        await criarVeiculo({ slug: 'esgotada-2026', cores: [cor('Azul', 0)] })

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos' })

        expect(resposta.statusCode).toBe(200)
        expect(resposta.json().itens.map((item: { slug: string }) => item.slug)).toEqual(['shineray-jet-50-2026'])
    })

    it('filtra pelo preço que o cliente paga agora (promocional vigente)', async () => {
        await criarVeiculo({ precoCentavos: 1000000, precoPromocionalCentavos: 800000, promocaoAte: AMANHA })

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { precoMaximo: '850000' } })

        expect(resposta.json().total).toBe(1)
    })

    it('busca por palavras em marca, modelo, versão e ano, sem diferenciar maiúsculas', async () => {
        await criarVeiculo()
        await criarVeiculo({ ...EDICAO_MOTO_USADA, slug: 'honda-cg-160-2021', cores: [cor('Preta', 1)] })

        const slugsDaBusca = async (busca: string) => {
            const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { busca } })
            return resposta.json().itens.map((item: { slug: string }) => item.slug)
        }

        expect(await slugsDaBusca('JET')).toEqual(['shineray-jet-50-2026'])
        expect(await slugsDaBusca('honda 2021')).toEqual(['honda-cg-160-2021'])
        expect(await slugsDaBusca('honda 2026')).toEqual([])
        expect(await slugsDaBusca('%')).toEqual([])
    })

    it('recusa busca vazia ou longa demais', async () => {
        const vazia = await app.inject({ method: 'GET', url: '/api/veiculos', query: { busca: '   ' } })
        const longa = await app.inject({ method: 'GET', url: '/api/veiculos', query: { busca: 'a'.repeat(61) } })

        expect(vazia.statusCode).toBe(400)
        expect(longa.statusCode).toBe(400)
    })

    it('filtra motos usadas sem misturar com as novas', async () => {
        await criarVeiculo()
        await criarVeiculo({ ...EDICAO_MOTO_USADA, slug: 'honda-cg-160-2021', cores: [cor('Preta', 1)] })

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { categoria: 'moto_usada' } })

        expect(resposta.statusCode).toBe(200)
        expect(resposta.json().itens).toEqual([expect.objectContaining({ slug: 'honda-cg-160-2021', categoria: 'moto_usada', km: 18500, condicao: 'seminova' })])
    })

    it('recusa filtro desconhecido ou marca fora da lista', async () => {
        const extra = await app.inject({ method: 'GET', url: '/api/veiculos', query: { ordem: 'preco' } })
        const marca = await app.inject({ method: 'GET', url: '/api/veiculos', query: { marca: 'inexistente' } })

        expect(extra.statusCode).toBe(400)
        expect(marca.statusCode).toBe(400)
        expect(marca.json()).toEqual({ mensagem: 'Requisição inválida' })
    })
})

describe('filtro de cor', () => {
    it('GET /api/cores lista só as cores com estoque, sem repetir', async () => {
        await criarVeiculo()
        await criarVeiculo({ slug: 'outra-2026', cores: [cor('PRETA', 1), cor('Azul', 3, '#0000ff')] })

        const resposta = await app.inject({ method: 'GET', url: '/api/cores' })
        const nomes = resposta.json().map((item: { nome: string }) => item.nome.toLowerCase())

        expect(resposta.statusCode).toBe(200)
        expect(nomes.sort()).toEqual(['azul', 'preta'])
        expect(resposta.body).not.toContain('quantidade')
    })

    it('?cor= acha a cor sem diferenciar maiúsculas e usa a foto dela como capa', async () => {
        const veiculo = await criarVeiculo({ cores: [cor('Preta', 2), cor('Branca', 1, '#ffffff')] })

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { cor: 'BRANCA' } })

        expect(resposta.json().total).toBe(1)
        expect(resposta.json().itens[0].capa).toBe(veiculo.cores[1]?.fotos[0]?.url)
    })

    it('?cor= não acha cor esgotada', async () => {
        await criarVeiculo()

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { cor: 'Vermelha' } })

        expect(resposta.json().total).toBe(0)
    })
})

describe('GET /api/veiculos/:slug', () => {
    it('mostra o detalhe sem a quantidade de cada cor', async () => {
        await criarVeiculo()

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos/shineray-jet-50-2026' })
        const cores = resposta.json().cores

        expect(resposta.statusCode).toBe(200)
        expect(cores.map((cor: { nome: string, disponivel: boolean }) => [cor.nome, cor.disponivel])).toEqual([['Preta', true], ['Vermelha', false]])
        expect(resposta.body).not.toContain('quantidade')
    })

    it('cada cor mostra o próprio hex e as próprias fotos, sem o publicId do Cloudinary', async () => {
        const veiculo = await criarVeiculo()

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos/shineray-jet-50-2026' })
        const [preta, vermelha] = resposta.json().cores

        expect(preta).toMatchObject({ hex: '#111111', fotos: [{ url: veiculo.cores[0]?.fotos[0]?.url }] })
        expect(vermelha.hex).toBe('#cc0000')
        expect(resposta.json()).not.toHaveProperty('fotos')
        expect(resposta.body).not.toContain('publicId')
    })

    it('cada cor leva um link de WhatsApp por unidade, com a mensagem da cor', async () => {
        await criarVeiculo()

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos/shineray-jet-50-2026' })
        const [preta] = resposta.json().cores

        expect(preta.whatsapp.map((item: { unidade: string }) => item.unidade)).toEqual(['cabo', 'ponte-dos-carvalhos'])
        expect(preta.whatsapp[0].link).toMatch(/^https:\/\/wa\.me\/558199990000\?text=.*cor%20Preta/)
        expect(preta.whatsapp[1].link).toMatch(/^https:\/\/wa\.me\/5581988880000\?text=.*cor%20Preta/)
    })

    it('bike sem marca sai com marca null e o WhatsApp usa só o modelo', async () => {
        await criarVeiculo({ categoria: 'bike_eletrica', marca: null, modelo: 'Scooter X', slug: 'scooter-x-2026', fichaTecnica: { autonomiaKm: 40 } })

        const detalhe = (await app.inject({ method: 'GET', url: '/api/veiculos/scooter-x-2026' })).json()
        const lista = (await app.inject({ method: 'GET', url: '/api/veiculos', query: { busca: 'scooter' } })).json()

        expect(detalhe.marca).toBeNull()
        expect(decodeURIComponent(detalhe.cores[0].whatsapp[0].link)).toContain('interesse no Scooter X, cor Preta')
        expect(lista.itens[0].marca).toBeNull()
    })

    it('esconde a promoção vencida', async () => {
        await criarVeiculo({ precoPromocionalCentavos: 800000, promocaoAte: ONTEM })

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos/shineray-jet-50-2026' })

        expect(resposta.json()).toMatchObject({ precoPromocionalCentavos: null, promocaoAte: null })
    })

    it('responde 404 para anúncio inexistente ou esgotado', async () => {
        await criarVeiculo({ cores: [cor('Preta', 0)] })

        const esgotado = await app.inject({ method: 'GET', url: '/api/veiculos/shineray-jet-50-2026' })
        const inexistente = await app.inject({ method: 'GET', url: '/api/veiculos/nao-existe' })

        expect(esgotado.statusCode).toBe(404)
        expect(inexistente.json()).toEqual({ mensagem: 'Veículo não encontrado' })
    })
})

describe('POST /api/veiculos/:slug/acesso e GET /api/inicio', () => {
    it('conta 1 acesso por visitante por dia e mostra em Mais procurados sem o número', async () => {
        await criarVeiculo()
        const acesso = { method: 'POST', url: '/api/veiculos/shineray-jet-50-2026/acesso', headers: { 'user-agent': 'teste' } } as const

        expect((await app.inject(acesso)).statusCode).toBe(204)
        expect((await app.inject(acesso)).statusCode).toBe(204)

        const linhas = await db('veiculoAcesso').count({ total: '*' }).first()
        const inicio = await app.inject({ method: 'GET', url: '/api/inicio' })

        expect(Number(linhas?.total)).toBe(1)
        expect(inicio.json().maisProcurados).toHaveLength(1)
        expect(inicio.body).not.toMatch(/acessos|contagem|total/i)
    })

    it('responde 204 para slug inexistente, sem gravar nada', async () => {
        const resposta = await app.inject({ method: 'POST', url: '/api/veiculos/nao-existe/acesso' })
        const linhas = await db('veiculoAcesso').count({ total: '*' }).first()

        expect(resposta.statusCode).toBe(204)
        expect(Number(linhas?.total)).toBe(0)
    })
})
