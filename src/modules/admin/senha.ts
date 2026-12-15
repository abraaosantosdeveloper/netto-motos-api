import bcrypt from 'bcryptjs'

// GUIA §6: bcrypt com custo >= 12
const CUSTO_BCRYPT = 12

export async function gerarHashSenha(senha: string) {
    return bcrypt.hash(senha, CUSTO_BCRYPT)
}

export async function conferirSenha(senha: string, senhaHash: string) {
    return bcrypt.compare(senha, senhaHash)
}
