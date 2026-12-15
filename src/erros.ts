// Erro previsto pela regra de negócio: a mensagem já está em português e pode ser mostrada ao usuário
export type ErroDeNegocio = Error & {
    statusCode: number
    ehDeNegocio: true
}

export function erroDeNegocio(statusCode: number, mensagem: string): ErroDeNegocio {
    return Object.assign(new Error(mensagem), { statusCode, ehDeNegocio: true as const })
}

export function ehErroDeNegocio(erro: unknown): erro is ErroDeNegocio {
    return erro instanceof Error && 'ehDeNegocio' in erro
}
