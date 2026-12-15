import { db } from '../../db/knex.js'
import type { Veiculo } from '../veiculos/veiculo.js'
import { paraVeiculo } from '../veiculos/veiculo-repositorio.js'

const DIAS_DOS_MAIS_PROCURADOS = 7
const DIAS_GUARDADOS = 30
const LIMITE_DOS_MAIS_PROCURADOS = 8

export type NovoAcesso = {
    veiculoId: number
    visitanteHash: string
}

const diasAtras = (dias: number) => db.raw('current_date - ?::int', [dias])

// O mesmo visitante conta uma vez por veículo e por dia (chave primária); a repetição é ignorada
export async function registrarAcesso({ veiculoId, visitanteHash }: NovoAcesso): Promise<void> {
    await db('veiculoAcesso')
        .insert({ veiculoId, visitanteHash })
        .onConflict(['veiculoId', 'dia', 'visitanteHash'])
        .ignore()
}

// Só a ordem sai daqui: a contagem fica no banco
export async function listarMaisProcurados(): Promise<Veiculo[]> {
    const linhas = await db('veiculo')
        .select('veiculo.*')
        .join('veiculoAcesso', 'veiculoAcesso.veiculoId', 'veiculo.id')
        .where('veiculo.disponivel', true)
        .where('veiculoAcesso.dia', '>', diasAtras(DIAS_DOS_MAIS_PROCURADOS))
        .groupBy('veiculo.id')
        .orderByRaw('count(*) desc')
        .limit(LIMITE_DOS_MAIS_PROCURADOS)

    return linhas.map(paraVeiculo)
}

export async function apagarAcessosAntigos(): Promise<number> {
    return db('veiculoAcesso').where('dia', '<', diasAtras(DIAS_GUARDADOS)).del()
}
