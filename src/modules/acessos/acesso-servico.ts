import { createHmac } from 'node:crypto'
import { env } from '../../config.js'
import { buscarDisponivelPorSlug } from '../veiculos/veiculo-repositorio.js'
import { registrarAcesso } from './acesso-repositorio.js'

export type Visitante = {
    ip: string
    userAgent: string
}

type AcessoDoDia = Visitante & {
    slug: string
    agora: Date
}

export function diaDoAcesso(agora: Date) {
    return agora.toISOString().slice(0, 10)
}

// O dia entra no hash como sal: o mesmo visitante vira outro hash no dia seguinte e não pode ser seguido
export function gerarHashDoVisitante(visitante: Visitante, dia: string) {
    return createHmac('sha256', env.SEGREDO_ACESSOS)
        .update(`${dia}|${visitante.ip}|${visitante.userAgent}`)
        .digest('hex')
}

export async function contarAcessoDoDia(acesso: AcessoDoDia) {
    const veiculo = await buscarDisponivelPorSlug(acesso.slug)

    if (!veiculo) return

    const visitanteHash = gerarHashDoVisitante(acesso, diaDoAcesso(acesso.agora))
    await registrarAcesso({ veiculoId: veiculo.id, visitanteHash })
}
