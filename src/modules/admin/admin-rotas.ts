import type { CookieSerializeOptions } from '@fastify/cookie'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { NOME_COOKIE_SESSAO, exigirSessao } from './admin-hooks.js'
import { segundosAte } from './admin-regras.js'
import { esquemaCodigo, esquemaLogin, esquemaLogout, esquemaSessao } from './admin-schemas.js'
import {
    buscarDadosAdmin,
    confirmarCodigo,
    encerrarSessao,
    iniciarLogin,
    type ConfirmacaoCodigo,
    type Credenciais,
} from './admin-servico.js'

// GUIA §6: cookie __Host- com HttpOnly, Secure, SameSite=Strict e Path=/
const OPCOES_COOKIE: CookieSerializeOptions = {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
}

// Limite por IP, além do bloqueio por conta (doc do @fastify/rate-limit: config.rateLimit por rota)
const LIMITE_POR_IP = { rateLimit: { max: 10, timeWindow: '1 minute' } }

const MENSAGEM = {
    credenciaisInvalidas: 'E-mail ou senha incorretos',
    codigoInvalido: 'Código inválido ou expirado',
    bloqueado: 'Muitas tentativas. Tente de novo em alguns minutos.',
    semSessao: 'Sessão inválida ou expirada',
} as const

function responderBloqueio(reply: FastifyReply, ate: Date) {
    return reply
        .code(429)
        .header('Retry-After', segundosAte(ate, new Date()))
        .send({ mensagem: MENSAGEM.bloqueado })
}

export async function rotasAdmin(app: FastifyInstance) {
    app.post<{ Body: Credenciais }>('/login', { schema: esquemaLogin, config: LIMITE_POR_IP }, async (request, reply) => {
        const resultado = await iniciarLogin(request.body, new Date())

        if (resultado.tipo === 'bloqueado') return responderBloqueio(reply, resultado.ate)
        if (resultado.tipo === 'credenciais_invalidas') return reply.code(401).send({ mensagem: MENSAGEM.credenciaisInvalidas })

        return reply.code(202).send({ etapa: 'codigo' })
    })

    app.post<{ Body: ConfirmacaoCodigo }>('/login/codigo', { schema: esquemaCodigo, config: LIMITE_POR_IP }, async (request, reply) => {
        const resultado = await confirmarCodigo(request.body, new Date())

        if (resultado.tipo === 'bloqueado') return responderBloqueio(reply, resultado.ate)
        if (resultado.tipo === 'codigo_invalido') return reply.code(401).send({ mensagem: MENSAGEM.codigoInvalido })

        return reply
            .setCookie(NOME_COOKIE_SESSAO, resultado.token, { ...OPCOES_COOKIE, expires: resultado.expiraEm })
            .send(resultado.admin)
    })

    app.get('/sessao', { schema: esquemaSessao, onRequest: exigirSessao }, async (request, reply) => {
        const admin = await buscarDadosAdmin(request.adminId)
        return admin ?? reply.code(401).send({ mensagem: MENSAGEM.semSessao })
    })

    app.post('/logout', { schema: esquemaLogout }, async (request, reply) => {
        const token = request.cookies[NOME_COOKIE_SESSAO]
        if (token) await encerrarSessao(token)

        return reply.clearCookie(NOME_COOKIE_SESSAO, OPCOES_COOKIE).code(204).send()
    })
}
