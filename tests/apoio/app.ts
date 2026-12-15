import type { FastifyInstance } from 'fastify'
import { expect, vi } from 'vitest'
import { construirApp } from '../../src/aplicacao.js'
import { enviarEmail } from '../../src/email/email.js'
import { NOME_COOKIE_SESSAO } from '../../src/modules/admin/admin-hooks.js'
import { ADMIN } from './fabricas.js'

// O e-mail é simulado (vi.mock no arquivo de teste): o código de 6 dígitos é lido do texto que seria enviado
function ultimoCodigoEnviado() {
    const email = vi.mocked(enviarEmail).mock.lastCall?.[0]
    return email?.texto.match(/\d{6}/)?.[0] ?? ''
}

// Faz as duas etapas do login e devolve o cookie da sessão
export async function entrarComoAdmin(app: FastifyInstance) {
    await app.inject({ method: 'POST', url: '/api/admin/login', payload: { email: ADMIN.email, senha: ADMIN.senha } })

    const resposta = await app.inject({
        method: 'POST',
        url: '/api/admin/login/codigo',
        payload: { email: ADMIN.email, codigo: ultimoCodigoEnviado() },
    })
    expect(resposta.statusCode).toBe(200)

    return { [NOME_COOKIE_SESSAO]: resposta.cookies[0]?.value ?? '' }
}

export { construirApp, ultimoCodigoEnviado }
