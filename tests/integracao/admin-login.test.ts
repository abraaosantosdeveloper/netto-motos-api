import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/db/knex.js'
import { alterarSenha } from '../../src/modules/admin/admin-repositorio.js'
import { NOME_COOKIE_SESSAO } from '../../src/modules/admin/admin-hooks.js'
import { construirApp, entrarComoAdmin, ultimoCodigoEnviado } from '../apoio/app.js'
import { fecharBanco, limparBanco } from '../apoio/banco.js'
import { ADMIN, criarAdmin } from '../apoio/fabricas.js'

// Nenhum e-mail de verdade sai nos testes
vi.mock('../../src/email/email.js', () => ({ enviarEmail: vi.fn(), verificarConexaoSmtp: vi.fn() }))

let app: FastifyInstance

beforeEach(async () => {
    vi.clearAllMocks()
    await limparBanco()
    await criarAdmin()
    app = await construirApp()
})
afterEach(() => app.close())
afterAll(fecharBanco)

const login = (senha: string, email = ADMIN.email) =>
    app.inject({ method: 'POST', url: '/api/admin/login', payload: { email, senha } })

const confirmar = (codigo: string) =>
    app.inject({ method: 'POST', url: '/api/admin/login/codigo', payload: { email: ADMIN.email, codigo } })

describe('POST /api/admin/login', () => {
    it('com a senha certa, pede o código enviado por e-mail', async () => {
        const resposta = await login(ADMIN.senha)

        expect(resposta.statusCode).toBe(202)
        expect(resposta.json()).toEqual({ etapa: 'codigo' })
        expect(ultimoCodigoEnviado()).toMatch(/^\d{6}$/)
    })

    it('guarda só o hash do código, nunca o código', async () => {
        await login(ADMIN.senha)
        const admin = await db('admin').where({ email: ADMIN.email }).first()

        expect(admin.codigoHash).toMatch(/^[0-9a-f]{64}$/)
        expect(admin.codigoHash).not.toBe(ultimoCodigoEnviado())
    })

    it('senha errada e e-mail inexistente recebem a mesma resposta', async () => {
        const senhaErrada = await login('senha-errada')
        const emailInexistente = await login(ADMIN.senha, 'ninguem@teste.local')

        expect(senhaErrada.statusCode).toBe(401)
        expect(emailInexistente.statusCode).toBe(401)
        expect(senhaErrada.json()).toEqual(emailInexistente.json())
    })

    it('na 5ª senha errada bloqueia a conta e informa o Retry-After', async () => {
        for (let tentativa = 1; tentativa < 5; tentativa++) expect((await login('errada')).statusCode).toBe(401)

        const bloqueio = await login('errada')
        const mesmoComSenhaCerta = await login(ADMIN.senha)

        expect(bloqueio.statusCode).toBe(429)
        expect(Number(bloqueio.headers['retry-after'])).toBeGreaterThan(0)
        expect(mesmoComSenhaCerta.statusCode).toBe(429)
    })

    it('recusa campo a mais no corpo', async () => {
        const resposta = await app.inject({
            method: 'POST',
            url: '/api/admin/login',
            payload: { email: ADMIN.email, senha: ADMIN.senha, admin: true },
        })

        expect(resposta.statusCode).toBe(400)
    })
})

describe('POST /api/admin/login/codigo', () => {
    it('com o código certo cria a sessão num cookie __Host- seguro', async () => {
        await login(ADMIN.senha)
        const resposta = await confirmar(ultimoCodigoEnviado())
        const cookie = resposta.cookies[0]

        expect(resposta.statusCode).toBe(200)
        expect(resposta.json()).toEqual({ nome: ADMIN.nome, email: ADMIN.email })
        expect(cookie).toMatchObject({ name: NOME_COOKIE_SESSAO, httpOnly: true, secure: true, sameSite: 'Strict', path: '/' })
        expect(cookie).not.toHaveProperty('domain')
    })

    it('guarda só o hash do token da sessão', async () => {
        const cookies = await entrarComoAdmin(app)
        const sessao = await db('sessao').first()

        expect(sessao.tokenHash).not.toBe(cookies[NOME_COOKIE_SESSAO])
        expect(sessao.tokenHash).toMatch(/^[0-9a-f]{64}$/)
    })

    it('o código só vale uma vez', async () => {
        await login(ADMIN.senha)
        const codigo = ultimoCodigoEnviado()

        expect((await confirmar(codigo)).statusCode).toBe(200)
        expect((await confirmar(codigo)).statusCode).toBe(401)
    })

    it('recusa código errado e conta como falha', async () => {
        await login(ADMIN.senha)
        const codigoErrado = ultimoCodigoEnviado() === '000000' ? '111111' : '000000'

        const resposta = await confirmar(codigoErrado)
        const admin = await db('admin').where({ email: ADMIN.email }).first()

        expect(resposta.statusCode).toBe(401)
        expect(admin.tentativasFalhas).toBe(1)
    })
})

describe('sessão do painel', () => {
    it('GET /api/admin/sessao responde 401 sem cookie e 200 com sessão válida', async () => {
        const semCookie = await app.inject({ method: 'GET', url: '/api/admin/sessao' })
        const cookies = await entrarComoAdmin(app)
        const comCookie = await app.inject({ method: 'GET', url: '/api/admin/sessao', cookies })

        expect(semCookie.statusCode).toBe(401)
        expect(comCookie.statusCode).toBe(200)
    })

    it('o logout apaga a sessão no banco e o cookie deixa de valer', async () => {
        const cookies = await entrarComoAdmin(app)

        const logout = await app.inject({ method: 'POST', url: '/api/admin/logout', cookies })
        const depois = await app.inject({ method: 'GET', url: '/api/admin/sessao', cookies })

        expect(logout.statusCode).toBe(204)
        expect(await db('sessao').first()).toBeUndefined()
        expect(depois.statusCode).toBe(401)
    })

    it('trocar a senha derruba as sessões abertas antes', async () => {
        const cookies = await entrarComoAdmin(app)
        const admin = await db('admin').where({ email: ADMIN.email }).first()

        await alterarSenha(admin.id, admin.senhaHash, new Date(Date.now() + 1000))
        const resposta = await app.inject({ method: 'GET', url: '/api/admin/sessao', cookies })

        expect(resposta.statusCode).toBe(401)
    })

    it('recusa um token inventado', async () => {
        const resposta = await app.inject({ method: 'GET', url: '/api/admin/sessao', cookies: { [NOME_COOKIE_SESSAO]: 'token-inventado' } })

        expect(resposta.statusCode).toBe(401)
    })
})
