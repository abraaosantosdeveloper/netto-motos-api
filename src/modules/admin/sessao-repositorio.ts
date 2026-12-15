import { db } from '../../db/knex.js'

export type NovaSessao = {
    tokenHash: string
    adminId: number
    expiraEm: Date
}

export type BuscaDeSessao = {
    tokenHash: string
    agora: Date
    vistoDesde: Date
}

export async function criarSessao({ tokenHash, adminId, expiraEm }: NovaSessao): Promise<void> {
    await db('sessao').insert({ tokenHash, adminId, expiraEm })
}

// Válida = dentro da duração máxima, sem inatividade longa e criada depois da última troca de senha
export async function buscarSessaoValida({ tokenHash, agora, vistoDesde }: BuscaDeSessao): Promise<{ adminId: number } | undefined> {
    return db('sessao')
        .select('sessao.adminId')
        .join('admin', 'admin.id', 'sessao.adminId')
        .where('sessao.tokenHash', tokenHash)
        .where('sessao.expiraEm', '>', agora)
        .where('sessao.vistoEm', '>', vistoDesde)
        .where('sessao.criadaEm', '>=', db.ref('admin.senhaAlteradaEm'))
        .first()
}

export async function tocarSessao(tokenHash: string, agora: Date): Promise<void> {
    await db('sessao').where({ tokenHash }).update({ vistoEm: agora })
}

export async function apagarSessao(tokenHash: string): Promise<void> {
    await db('sessao').where({ tokenHash }).del()
}

export async function apagarSessoesDoAdmin(adminId: number): Promise<void> {
    await db('sessao').where({ adminId }).del()
}

export async function apagarSessoesVencidas(agora: Date): Promise<number> {
    return db('sessao').where('expiraEm', '<=', agora).del()
}
