import type { FastifyReply, FastifyRequest } from 'fastify'
import { validarSessao } from './admin-servico.js'

export const NOME_COOKIE_SESSAO = '__Host-nm_admin'

declare module 'fastify' {
    interface FastifyRequest {
        // Preenchido pelo exigirSessao; só existe nas rotas protegidas por ele
        adminId: number
    }
}

// Hook onRequest das rotas do painel: sem sessão válida, responde 401 e a rota não roda
export async function exigirSessao(request: FastifyRequest, reply: FastifyReply) {
    const token = request.cookies[NOME_COOKIE_SESSAO]
    const adminId = token ? await validarSessao(token, new Date()) : undefined

    if (adminId === undefined) return reply.code(401).send({ mensagem: 'Sessão inválida ou expirada' })

    request.adminId = adminId
}
