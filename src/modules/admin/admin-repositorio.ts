import { db } from '../../db/knex.js'
import type { Admin } from './admin-model.js'

export type NovoAdmin = Pick<Admin, 'nome' | 'email' | 'senhaHash'>

export type Falha = Pick<Admin, 'tentativasFalhas' | 'bloqueadoAte'>

// atualizado_em é responsabilidade do repositório (não há trigger no banco)
const atualizarAdmin = (id: number, campos: Partial<Admin>) =>
    db('admin').where({ id }).update({ ...campos, atualizadoEm: db.fn.now(3) })

export async function buscarAdminPorEmail(email: string): Promise<Admin | undefined> {
    return db('admin').where({ email }).first()
}

export async function buscarAdminPorId(id: number): Promise<Admin | undefined> {
    return db('admin').where({ id }).first()
}

export async function inserirAdmin({ nome, email, senhaHash }: NovoAdmin): Promise<void> {
    await db('admin').insert({ nome, email, senhaHash })
}

// Os valores vêm calculados do serviço, que conhece a regra de bloqueio
export async function registrarFalha(id: number, { tentativasFalhas, bloqueadoAte }: Falha): Promise<void> {
    await atualizarAdmin(id, { tentativasFalhas, bloqueadoAte })
}

export async function salvarCodigo(id: number, codigoHash: string, codigoExpiraEm: Date): Promise<void> {
    await atualizarAdmin(id, { codigoHash, codigoExpiraEm })
}

export async function limparCodigo(id: number): Promise<void> {
    await atualizarAdmin(id, { codigoHash: null, codigoExpiraEm: null })
}

export async function confirmarLogin(id: number, agora: Date): Promise<void> {
    await atualizarAdmin(id, {
        tentativasFalhas: 0,
        bloqueadoAte: null,
        ultimoLoginEm: agora,
        validadoEm: agora,
        codigoHash: null,
        codigoExpiraEm: null,
    })
}

// Sessões criadas antes de senha_alterada_em deixam de valer (ver buscarSessaoValida)
export async function alterarSenha(id: number, senhaHash: string, agora: Date): Promise<void> {
    await atualizarAdmin(id, { senhaHash, senhaAlteradaEm: agora })
}
