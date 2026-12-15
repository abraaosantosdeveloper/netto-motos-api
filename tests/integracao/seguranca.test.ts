import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { construirApp } from '../../src/aplicacao.js'
import { db } from '../../src/db/knex.js'
import { fecharBanco, limparBanco } from '../apoio/banco.js'
import { criarVeiculo } from '../apoio/fabricas.js'

let app: FastifyInstance

beforeEach(async () => {
    await limparBanco()
    app = await construirApp()
})
afterEach(() => app.close())
afterAll(fecharBanco)

describe('CORS', () => {
    it('libera as origens do site', async () => {
        const permitida = await app.inject({ method: 'GET', url: '/api/saude', headers: { origin: 'https://nettomotos.com.br' } })

        expect(permitida.statusCode).toBe(200)
        expect(permitida.headers['access-control-allow-origin']).toBe('https://nettomotos.com.br')
    })

    it('recusa com 403 a origem desconhecida, inclusive no preflight', async () => {
        const origin = 'https://site-malicioso.com'
        const leitura = await app.inject({ method: 'GET', url: '/api/saude', headers: { origin } })
        const preflight = await app.inject({
            method: 'OPTIONS',
            url: '/api/admin/login',
            headers: { origin, 'access-control-request-method': 'POST' },
        })

        expect(leitura.statusCode).toBe(403)
        expect(leitura.json()).toEqual({ mensagem: 'Origem não permitida' })
        expect(leitura.headers['access-control-allow-origin']).toBeUndefined()
        expect(preflight.statusCode).toBe(403)
    })

    it('sem o cabeçalho Origin, a requisição segue normal', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/api/saude' })

        expect(resposta.statusCode).toBe(200)
    })
})

describe('cabeçalhos de segurança (helmet)', () => {
    it('envia nosniff, frame-ancestors e HSTS', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/api/saude' })

        expect(resposta.headers['x-content-type-options']).toBe('nosniff')
        expect(resposta.headers['content-security-policy']).toContain("frame-ancestors 'self'")
        expect(resposta.headers['strict-transport-security']).toBeDefined()
        expect(resposta.headers['x-powered-by']).toBeUndefined()
    })

    it('a CSP libera só o Cloudinary além da própria origem, para as fotos e o upload do painel', async () => {
        const csp = (await app.inject({ method: 'GET', url: '/api/saude' })).headers['content-security-policy']

        expect(csp).toContain('img-src \'self\' data: https://res.cloudinary.com')
        expect(csp).toContain('connect-src \'self\' https://api.cloudinary.com')
        expect(csp).toContain('script-src \'self\'')
    })
})

describe('injeção de SQL', () => {
    it('o slug com SQL é recusado pelo schema', async () => {
        const resposta = await app.inject({ method: 'GET', url: `/api/veiculos/${encodeURIComponent("x' OR '1'='1")}` })

        expect(resposta.statusCode).toBe(400)
    })

    it('filtro com SQL não passa da validação e não apaga nada', async () => {
        await criarVeiculo()

        const resposta = await app.inject({ method: 'GET', url: '/api/veiculos', query: { precoMaximo: '1; DROP TABLE veiculo; --' } })

        expect(resposta.statusCode).toBe(400)
        expect(await db.schema.hasTable('veiculo')).toBe(true)
    })
})

describe('erros', () => {
    it('não mostram stack, SQL nem nome de tabela', async () => {
        const respostas = await Promise.all([
            app.inject({ method: 'GET', url: '/api/veiculos', query: { pagina: 'abc' } }),
            app.inject({ method: 'POST', url: '/api/admin/login', payload: '{json quebrado', headers: { 'content-type': 'application/json' } }),
            app.inject({ method: 'GET', url: '/rota-que-nao-existe' }),
        ])

        for (const resposta of respostas) {
            expect(Object.keys(resposta.json())).toEqual(['mensagem'])
            expect(resposta.body).not.toMatch(/stack|select|veiculo_|knex|at .+\.ts/i)
        }
    })
})

describe('limite de requisições', () => {
    it('o login aceita no máximo 10 tentativas por minuto por IP', async () => {
        const tentativa = () => app.inject({ method: 'POST', url: '/api/admin/login', payload: { email: 'x@teste.local', senha: 'x' } })

        for (let numero = 1; numero <= 10; numero++) await tentativa()
        const resposta = await tentativa()

        expect(resposta.statusCode).toBe(429)
        expect(resposta.json()).toEqual({ mensagem: 'Muitas requisições. Tente de novo em instantes' })
    })
})

describe('painel estático', () => {
    it('/admin não é indexado por buscadores', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/admin/' })

        expect(resposta.headers['x-robots-tag']).toBe('noindex')
    })
})
