import type { Admin } from './admin-model.js'
import { mesmoHash } from './token.js'

export const LIMITE_TENTATIVAS = 5
export const MINUTOS_BLOQUEIO = 15
export const MINUTOS_CODIGO = 10

const MS_POR_MINUTO = 60_000
const MS_POR_SEGUNDO = 1_000

export type Falha = Pick<Admin, 'tentativasFalhas' | 'bloqueadoAte'>

export function somarMinutos(data: Date, minutos: number) {
    return new Date(data.getTime() + minutos * MS_POR_MINUTO)
}

export function segundosAte(fim: Date, agora: Date) {
    return Math.max(1, Math.ceil((fim.getTime() - agora.getTime()) / MS_POR_SEGUNDO))
}

export function estaBloqueado(admin: Pick<Admin, 'bloqueadoAte'>, agora: Date): admin is { bloqueadoAte: Date } {
    return admin.bloqueadoAte !== null && admin.bloqueadoAte > agora
}

// A 5ª falha bloqueia por 15 minutos e zera o contador para a contagem recomeçar depois do bloqueio
export function calcularFalha(tentativasFalhas: number, agora: Date): Falha {
    const tentativas = tentativasFalhas + 1

    return tentativas >= LIMITE_TENTATIVAS
        ? { tentativasFalhas: 0, bloqueadoAte: somarMinutos(agora, MINUTOS_BLOQUEIO) }
        : { tentativasFalhas: tentativas, bloqueadoAte: null }
}

export function codigoVencido(admin: Pick<Admin, 'codigoExpiraEm'>, agora: Date) {
    return admin.codigoExpiraEm !== null && admin.codigoExpiraEm <= agora
}

export function codigoValido(admin: Pick<Admin, 'codigoHash' | 'codigoExpiraEm'>, codigoHash: string, agora: Date) {
    return admin.codigoHash !== null
        && admin.codigoExpiraEm !== null
        && admin.codigoExpiraEm > agora
        && mesmoHash(admin.codigoHash, codigoHash)
}
