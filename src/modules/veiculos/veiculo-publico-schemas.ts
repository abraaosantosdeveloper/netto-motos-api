import { CATEGORIAS, MARCAS } from './categorias.js'

const PADRAO_DE_SLUG = '^[a-z0-9]+(-[a-z0-9]+)*$'
const PAGINA_MAXIMA = 1000
const TAMANHO_MAXIMO_DO_NOME_DA_COR = 40
const TAMANHO_MAXIMO_DA_BUSCA = 60

const textoOuNulo = { type: ['string', 'null'] } as const
const dataOuNula = { type: ['string', 'null'], format: 'date-time' } as const

export const schemaErro = {
    type: 'object',
    properties: { mensagem: { type: 'string' } },
    required: ['mensagem'],
} as const

export const schemaSaude = {
    type: 'object',
    properties: { status: { type: 'string' } },
    required: ['status'],
} as const

export const schemaParametroSlug = {
    type: 'object',
    properties: { slug: { type: 'string', pattern: PADRAO_DE_SLUG, maxLength: 150 } },
    required: ['slug'],
    additionalProperties: false,
} as const

export const schemaFiltroDeCores = {
    type: 'object',
    properties: { categoria: { type: 'string', enum: Object.keys(CATEGORIAS) } },
    additionalProperties: false,
} as const

export const schemaCoresDoCatalogo = {
    type: 'array',
    items: {
        type: 'object',
        properties: { nome: { type: 'string' }, hex: { type: 'string' } },
        required: ['nome', 'hex'],
    },
} as const

export const schemaFiltrosDaVitrine = {
    type: 'object',
    properties: {
        categoria: { type: 'string', enum: Object.keys(CATEGORIAS) },
        marca: { type: 'string', enum: Object.keys(MARCAS) },
        cor: { type: 'string', minLength: 1, maxLength: TAMANHO_MAXIMO_DO_NOME_DA_COR },
        // Texto livre da busca do site; o pattern exige pelo menos um caractere que não seja espaço
        busca: { type: 'string', minLength: 1, maxLength: TAMANHO_MAXIMO_DA_BUSCA, pattern: '\\S' },
        precoMinimo: { type: 'integer', minimum: 0 },
        precoMaximo: { type: 'integer', minimum: 1 },
        pagina: { type: 'integer', minimum: 1, maximum: PAGINA_MAXIMA, default: 1 },
    },
    additionalProperties: false,
} as const

const propriedadesDoResumo = {
    slug: { type: 'string' },
    categoria: { type: 'string' },
    marca: { type: 'string' },
    modelo: { type: 'string' },
    versao: textoOuNulo,
    ano: { type: 'integer' },
    km: { type: 'integer' },
    condicao: textoOuNulo,
    precoCentavos: { type: 'integer' },
    precoPromocionalCentavos: { type: ['integer', 'null'] },
    promocaoAte: dataOuNula,
    capa: textoOuNulo,
} as const

const schemaResumo = {
    type: 'object',
    properties: propriedadesDoResumo,
    required: Object.keys(propriedadesDoResumo),
} as const

const listaDeResumos = { type: 'array', items: schemaResumo } as const

export const schemaInicio = {
    type: 'object',
    properties: {
        ofertas: listaDeResumos,
        maisProcurados: listaDeResumos,
        novidades: listaDeResumos,
    },
    required: ['ofertas', 'maisProcurados', 'novidades'],
} as const

export const schemaPaginaDaVitrine = {
    type: 'object',
    properties: {
        itens: listaDeResumos,
        total: { type: 'integer' },
        pagina: { type: 'integer' },
        porPagina: { type: 'integer' },
    },
    required: ['itens', 'total', 'pagina', 'porPagina'],
} as const

const listaDeFotos = {
    type: 'array',
    items: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
} as const

const schemaCorPublica = {
    type: 'object',
    properties: {
        id: { type: 'string' },
        nome: { type: 'string' },
        hex: { type: 'string' },
        disponivel: { type: 'boolean' },
        fotos: listaDeFotos,
        whatsapp: {
            type: 'array',
            items: {
                type: 'object',
                properties: { unidade: { type: 'string' }, link: { type: 'string' } },
                required: ['unidade', 'link'],
            },
        },
    },
    required: ['id', 'nome', 'hex', 'disponivel', 'fotos', 'whatsapp'],
} as const

export const schemaDetalhe = {
    type: 'object',
    properties: {
        ...propriedadesDoResumo,
        descricao: textoOuNulo,
        // A ficha muda por categoria e já foi validada pelo schema da categoria ao ser gravada
        fichaTecnica: { type: 'object', additionalProperties: true },
        cores: { type: 'array', items: schemaCorPublica },
    },
    required: [...Object.keys(propriedadesDoResumo), 'descricao', 'fichaTecnica', 'cores'],
} as const
