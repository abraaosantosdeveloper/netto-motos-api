export type Admin = {
    id: number
    nome: string
    email: string
    senhaHash: string
    tentativasFalhas: number
    bloqueadoAte: Date | null
    ultimoLoginEm: Date | null
    validadoEm: Date | null
    codigoHash: string | null
    codigoExpiraEm: Date | null
    senhaAlteradaEm: Date
    criadoEm: Date
    atualizadoEm: Date
}

export type DadosAdmin = Pick<Admin, 'nome' | 'email'>
