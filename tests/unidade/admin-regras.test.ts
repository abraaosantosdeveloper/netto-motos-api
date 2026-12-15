import { describe, expect, it } from 'vitest'
import {
    LIMITE_TENTATIVAS,
    MINUTOS_BLOQUEIO,
    calcularFalha,
    codigoValido,
    codigoVencido,
    estaBloqueado,
    segundosAte,
    somarMinutos,
} from '../../src/modules/admin/admin-regras.js'
import { hashSha256 } from '../../src/modules/admin/token.js'

const AGORA = new Date('2026-12-14T12:00:00.000Z')

describe('bloqueio de login', () => {
    it('conta a falha sem bloquear antes do limite', () => {
        expect(calcularFalha(LIMITE_TENTATIVAS - 2, AGORA)).toEqual({ tentativasFalhas: LIMITE_TENTATIVAS - 1, bloqueadoAte: null })
    })

    it('na 5ª falha bloqueia por 15 minutos e zera o contador', () => {
        expect(calcularFalha(LIMITE_TENTATIVAS - 1, AGORA)).toEqual({
            tentativasFalhas: 0,
            bloqueadoAte: somarMinutos(AGORA, MINUTOS_BLOQUEIO),
        })
    })

    it('está bloqueado só enquanto bloqueado_ate está no futuro', () => {
        expect(estaBloqueado({ bloqueadoAte: somarMinutos(AGORA, 1) }, AGORA)).toBe(true)
        expect(estaBloqueado({ bloqueadoAte: AGORA }, AGORA)).toBe(false)
        expect(estaBloqueado({ bloqueadoAte: null }, AGORA)).toBe(false)
    })

    it('o Retry-After nunca é menor que 1 segundo', () => {
        expect(segundosAte(somarMinutos(AGORA, MINUTOS_BLOQUEIO), AGORA)).toBe(MINUTOS_BLOQUEIO * 60)
        expect(segundosAte(AGORA, AGORA)).toBe(1)
    })
})

describe('código de verificação por e-mail', () => {
    const codigoHash = hashSha256('123456')
    const comCodigo = { codigoHash, codigoExpiraEm: somarMinutos(AGORA, 10) }

    it('aceita o código certo dentro da validade', () => {
        expect(codigoValido(comCodigo, hashSha256('123456'), AGORA)).toBe(true)
    })

    it('recusa código errado, vencido ou inexistente', () => {
        expect(codigoValido(comCodigo, hashSha256('654321'), AGORA)).toBe(false)
        expect(codigoValido(comCodigo, codigoHash, somarMinutos(AGORA, 10))).toBe(false)
        expect(codigoValido({ codigoHash: null, codigoExpiraEm: null }, codigoHash, AGORA)).toBe(false)
    })

    it('diz quando o código venceu', () => {
        expect(codigoVencido(comCodigo, somarMinutos(AGORA, 10))).toBe(true)
        expect(codigoVencido(comCodigo, AGORA)).toBe(false)
        expect(codigoVencido({ codigoExpiraEm: null }, AGORA)).toBe(false)
    })
})
