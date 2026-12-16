import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { construirApp } from '../../src/aplicacao.js'
import { fecharBanco, limparBanco } from '../apoio/banco.js'
import { cor, criarVeiculo } from '../apoio/fabricas.js'

let app: FastifyInstance

beforeEach(async () => {
    await limparBanco()
    app = await construirApp()
})
afterEach(() => app.close())
afterAll(fecharBanco)

describe('GET /sitemap-veiculos.xml', () => {
    it('lista a página de cada anúncio com estoque, com a data da última alteração', async () => {
        await criarVeiculo()
        await criarVeiculo({ slug: 'esgotada-2026', cores: [cor('Azul', 0)] })

        const resposta = await app.inject({ method: 'GET', url: '/sitemap-veiculos.xml' })

        expect(resposta.statusCode).toBe(200)
        expect(resposta.headers['content-type']).toContain('application/xml')
        expect(resposta.body).toContain('<loc>https://nettomotos.com.br/veiculo.html?slug=shineray-jet-50-2026</loc>')
        expect(resposta.body).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}T[\d:.]+Z<\/lastmod>/)
        expect(resposta.body).not.toContain('esgotada-2026')
    })

    it('sem anúncios, devolve um sitemap vazio e válido', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/sitemap-veiculos.xml' })

        expect(resposta.statusCode).toBe(200)
        expect(resposta.body).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
        expect(resposta.body).not.toContain('<url>')
    })
})
