import { randomUUID } from 'node:crypto'
import { inserirAdmin } from '../../src/modules/admin/admin-repositorio.js'
import { gerarHashSenha } from '../../src/modules/admin/senha.js'
import type { Cor, NovoVeiculo } from '../../src/modules/veiculos/veiculo.js'
import { inserir } from '../../src/modules/veiculos/veiculo-repositorio.js'

export const ADMIN = {
    nome: 'Admin de Teste',
    email: 'admin@teste.local',
    senha: 'senha-de-teste-123',
}

export async function criarAdmin() {
    await inserirAdmin({ nome: ADMIN.nome, email: ADMIN.email, senhaHash: await gerarHashSenha(ADMIN.senha) })
}

// O que o painel envia ao editar (as cores têm rotas próprias)
export const EDICAO_MOTO = {
    categoria: 'moto',
    marca: 'shineray',
    modelo: 'Jet 50',
    versao: null,
    ano: 2026,
    km: 0,
    condicao: null,
    precoCentavos: 899000,
    descricao: 'Moto de teste',
    fichaTecnica: { cilindradaCc: 50, potenciaCv: 3.5, combustivel: 'gasolina', partida: 'eletrica', tanqueLitros: 5 },
} as const

export const PASTA_MOTOS = 'netto-motos/motos/'
export const PASTA_MOTOS_USADAS = 'netto-motos/motos_usadas/'

// Moto usada: a mesma ficha da moto nova, com quilometragem
export const EDICAO_MOTO_USADA = {
    ...EDICAO_MOTO,
    categoria: 'moto_usada',
    marca: 'honda',
    modelo: 'CG 160',
    ano: 2021,
    km: 18500,
    condicao: 'seminova',
    descricao: 'Moto usada de teste',
    fichaTecnica: { cilindradaCc: 162.7, potenciaCv: 15, combustivel: 'flex', partida: 'eletrica', tanqueLitros: 14 },
} as const

// Cada cor tem estoque e fotos próprias; nenhuma cor existe sem foto
export function cor(nome: string, quantidade: number, hex = '#111111'): Cor {
    const publicId = `${PASTA_MOTOS}${nome.toLowerCase()}-${randomUUID()}`
    return { id: randomUUID(), nome, hex, quantidade, fotos: [{ url: `https://res.cloudinary.com/nuvem-de-teste/${publicId}.jpg`, publicId }] }
}

// O anúncio como fica no banco
export const MOTO: NovoVeiculo = {
    ...EDICAO_MOTO,
    slug: 'shineray-jet-50-2026',
    precoPromocionalCentavos: null,
    promocaoAte: null,
    cores: [cor('Preta', 2), cor('Vermelha', 0, '#cc0000')],
}

export async function criarVeiculo(alteracoes: Partial<NovoVeiculo> = {}) {
    return inserir({ ...MOTO, ...alteracoes } as NovoVeiculo)
}
