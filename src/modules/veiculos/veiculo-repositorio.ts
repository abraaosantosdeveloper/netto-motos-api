import { db } from '../../db/knex.js'
import type { Categoria } from './categorias.js'
import type { Cor, Foto, NovoVeiculo, Promocao, Veiculo } from './veiculo.js'

export const TAMANHO_DA_PAGINA = 12
const LIMITE_DOS_DESTAQUES = 8

// No jsonb a foto fica como { url, public_id }, igual ao schema-postgres.sql
type FotoNoBanco = { url: string, public_id: string }
type CorNoBanco = Omit<Cor, 'fotos'> & { fotos: FotoNoBanco[] }
export type LinhaVeiculo = Record<string, unknown> & { cores: CorNoBanco[] }

export type FiltrosDaVitrine = {
    categoria?: Categoria
    marca?: string
    cor?: string
    busca?: string
    precoMinimoCentavos?: number
    precoMaximoCentavos?: number
    pagina: number
}

export type Paginacao = {
    pagina: number
    tamanho: number
}

export type Pagina = {
    itens: Veiculo[]
    total: number
}

const paraFoto = (foto: FotoNoBanco): Foto => ({ url: foto.url, publicId: foto.public_id })

const paraFotoNoBanco = (foto: Foto): FotoNoBanco => ({ url: foto.url, public_id: foto.publicId })

const paraCor = (cor: CorNoBanco): Cor => ({ ...cor, fotos: cor.fotos.map(paraFoto) })

const paraCorNoBanco = (cor: Cor): CorNoBanco => ({ ...cor, fotos: cor.fotos.map(paraFotoNoBanco) })

export const paraVeiculo = ({ cores, ...colunas }: LinhaVeiculo) => ({ ...colunas, cores: cores.map(paraCor) }) as Veiculo

const primeiroVeiculo = (linhas: LinhaVeiculo[]) => linhas[0] && paraVeiculo(linhas[0])

// O driver pg grava array JS como array do Postgres, não como jsonb: por isso o JSON.stringify
const paraColunas = (dados: Partial<NovoVeiculo>) => ({
    ...dados,
    cores: dados.cores && JSON.stringify(dados.cores.map(paraCorNoBanco)),
    fichaTecnica: dados.fichaTecnica && JSON.stringify(dados.fichaTecnica),
})

// Preço que o cliente paga agora: o promocional enquanto a promoção vale
const precoAtual = () => db.raw('case when ?? > now() then ?? else ?? end', ['promocaoAte', 'precoPromocionalCentavos', 'precoCentavos'])

const contar = async (consulta: ReturnType<typeof db>) => {
    const resultado = await consulta.clone().count({ total: '*' }).first()
    return Number(resultado?.total ?? 0)
}

// Alguma cor com esse nome (sem diferenciar maiúsculas) e com estoque
const comCorEmEstoque = (nome: string) => db.raw(
    'exists (select 1 from jsonb_array_elements(??) as cor where lower(cor->>\'nome\') = lower(?) and (cor->>\'quantidade\')::int > 0)',
    ['cores', nome],
)

const disponiveis = () => db('veiculo').where({ disponivel: true })

// Busca do site: cada palavra precisa aparecer em marca, modelo, versão ou ano (sem diferenciar maiúsculas).
// % e _ digitados valem como texto, não como curinga do LIKE
const escaparCuringas = (texto: string) => texto.replace(/[\\%_]/g, '\\$&')
const textoDoAnuncioContem = (palavra: string) => db.raw(
    'concat_ws(\' \', ??, ??, ??, ??::text) ilike ?',
    ['marca', 'modelo', 'versao', 'ano', `%${escaparCuringas(palavra)}%`],
)
const palavrasDaBusca = (busca: string) => busca.trim().split(/\s+/).filter(Boolean)

// ---------- Vitrine pública (só veículos com estoque) ----------

export async function listarVitrine({ categoria, marca, cor, busca, precoMinimoCentavos, precoMaximoCentavos, pagina }: FiltrosDaVitrine): Promise<Pagina> {
    const consulta = disponiveis().modify((filtrada) => {
        if (categoria) filtrada.where({ categoria })
        if (marca) filtrada.where({ marca })
        if (cor) filtrada.whereRaw(comCorEmEstoque(cor))
        if (busca) palavrasDaBusca(busca).forEach((palavra) => filtrada.whereRaw(textoDoAnuncioContem(palavra)))
        if (precoMinimoCentavos !== undefined) filtrada.where(precoAtual(), '>=', precoMinimoCentavos)
        if (precoMaximoCentavos !== undefined) filtrada.where(precoAtual(), '<=', precoMaximoCentavos)
    })

    const [linhas, total] = await Promise.all([
        consulta.clone().orderBy('criadoEm', 'desc').limit(TAMANHO_DA_PAGINA).offset((pagina - 1) * TAMANHO_DA_PAGINA),
        contar(consulta),
    ])

    return { itens: linhas.map(paraVeiculo), total }
}

export async function buscarDisponivelPorSlug(slug: string): Promise<Veiculo | undefined> {
    const linha = await disponiveis().where({ slug }).first()
    return linha && paraVeiculo(linha)
}

export type EntradaDoSitemap = Pick<Veiculo, 'slug' | 'atualizadoEm'>

// Os mesmos anúncios que a vitrine mostra: o sitemap não pode apontar para página que responde "indisponível"
export async function listarParaSitemap(): Promise<EntradaDoSitemap[]> {
    return disponiveis().select('slug', 'atualizadoEm').orderBy('slug')
}

export async function listarOfertasVigentes(): Promise<Veiculo[]> {
    const linhas = await disponiveis().where('promocaoAte', '>', db.fn.now()).orderBy('promocaoAte').limit(LIMITE_DOS_DESTAQUES)
    return linhas.map(paraVeiculo)
}

export async function listarNovidades(): Promise<Veiculo[]> {
    const linhas = await disponiveis().orderBy('criadoEm', 'desc').limit(LIMITE_DOS_DESTAQUES)
    return linhas.map(paraVeiculo)
}

export type CorDoCatalogo = Pick<Cor, 'nome' | 'hex'>

// Cores com estoque na vitrine, uma por nome (sem diferenciar maiúsculas), para o filtro de cor
export async function listarCoresDisponiveis(categoria?: Categoria): Promise<CorDoCatalogo[]> {
    return disponiveis()
        .crossJoin(db.raw('jsonb_array_elements(??) as cor', ['cores']))
        .select(db.raw('distinct on (lower(cor->>\'nome\')) cor->>\'nome\' as nome, cor->>\'hex\' as hex'))
        .whereRaw('(cor->>\'quantidade\')::int > 0')
        .modify((filtrada) => {
            if (categoria) filtrada.where({ categoria })
        })
        .orderBy(db.raw('lower(cor->>\'nome\')'))
}

// ---------- Painel do admin (todos, com ou sem estoque) ----------

// Quais destes public_id já estão em alguma cor de qualquer veículo (uma foto não pode servir a dois anúncios)
export async function fotosEmUso(publicIds: string[]): Promise<string[]> {
    const linhas: { publicId: string }[] = await db('veiculo')
        .crossJoin(db.raw('jsonb_path_query(??, \'$[*].fotos[*].public_id\') as foto', ['cores']))
        .distinct(db.raw('foto #>> \'{}\' as public_id'))
        .whereRaw('foto #>> \'{}\' = any(?)', [publicIds])

    return linhas.map((linha) => linha.publicId)
}

export async function listarTodos({ pagina, tamanho }: Paginacao): Promise<Pagina> {
    const consulta = db('veiculo')

    const [linhas, total] = await Promise.all([
        consulta.clone().orderBy('atualizadoEm', 'desc').limit(tamanho).offset((pagina - 1) * tamanho),
        contar(consulta),
    ])

    return { itens: linhas.map(paraVeiculo), total }
}

export async function buscarPorId(id: number): Promise<Veiculo | undefined> {
    const linha = await db('veiculo').where({ id }).first()
    return linha && paraVeiculo(linha)
}

export async function buscarPorSlug(slug: string): Promise<Veiculo | undefined> {
    const linha = await db('veiculo').where({ slug }).first()
    return linha && paraVeiculo(linha)
}

export async function slugExiste(slug: string): Promise<boolean> {
    const linha = await db('veiculo').select('id').where({ slug }).first()
    return linha !== undefined
}

export async function inserir(dados: NovoVeiculo): Promise<Veiculo> {
    const linhas = await db('veiculo').insert(paraColunas(dados)).returning('*')
    return paraVeiculo(linhas[0])
}

// atualizado_em é responsabilidade do repositório (não há trigger no banco)
export async function atualizar(id: number, dados: Partial<NovoVeiculo>): Promise<Veiculo | undefined> {
    const linhas = await db('veiculo')
        .where({ id })
        .update({ ...paraColunas(dados), atualizadoEm: db.fn.now(3) })
        .returning('*')

    return primeiroVeiculo(linhas)
}

export async function atualizarCores(id: number, cores: Cor[]): Promise<Veiculo | undefined> {
    return atualizar(id, { cores })
}

export async function atualizarPromocao(id: number, promocao: Promocao): Promise<Veiculo | undefined> {
    return atualizar(id, promocao)
}

// Devolve o veículo apagado, para o serviço remover as fotos de todas as cores no Cloudinary
export async function remover(id: number): Promise<Veiculo | undefined> {
    const linhas = await db('veiculo').where({ id }).del().returning('*')
    return primeiroVeiculo(linhas)
}
