import { CATEGORIAS, CATEGORIA_COM_MARCA_LIVRE, MARCAS } from './categorias.js'
import type { Categoria } from './categorias.js'
import type { NovoVeiculo } from './veiculo.js'

export type { Paginacao } from './veiculo-repositorio.js'

// JSON Schema das rotas do painel (Fastify + Ajv). Tudo com additionalProperties: false:
// campo que não está declarado aqui não entra

export const TAMANHO_PADRAO_PAGINA = 20
export const TAMANHO_MAXIMO_PAGINA = 50
export const MAXIMO_DE_CORES = 30
export const MAXIMO_DE_FOTOS_POR_COR = 15

const texto = (maximo: number) => ({ type: 'string', minLength: 1, maxLength: maximo }) as const
const textoOpcional = (maximo: number) => ({ type: ['string', 'null'], minLength: 1, maxLength: maximo, default: null }) as const
const inteiroPositivo = { type: 'integer', minimum: 1 } as const
const numeroPositivo = { type: 'number', exclusiveMinimum: 0 } as const
// Potência e bateria são opcionais e aceitam 0: o lojista nem sempre sabe (o site não mostra o campo vazio nem o 0)
const inteiroOuNaoInformado = { type: 'integer', minimum: 0 } as const
const numeroOuNaoInformado = { type: 'number', minimum: 0 } as const
const dataHora = { type: 'string', format: 'date-time' } as const
const mensagemDeErro = { type: 'object', properties: { mensagem: { type: 'string' } } } as const

// ---------- Fichas técnicas: uma por categoria ----------

const fichaMoto = {
    type: 'object',
    additionalProperties: false,
    required: ['cilindradaCc', 'potenciaCv', 'combustivel', 'partida', 'tanqueLitros'],
    properties: {
        cilindradaCc: numeroPositivo,
        potenciaCv: numeroPositivo,
        combustivel: { enum: ['gasolina', 'flex'] },
        partida: { enum: ['eletrica', 'pedal', 'eletrica_e_pedal'] },
        tanqueLitros: numeroPositivo,
    },
} as const

export const TIPOS_DE_BATERIA = ['litio', 'litio_ferro_fosfato', 'chumbo_acido', 'grafeno', 'niquel', 'outro'] as const

const fichaBikeEletrica = {
    type: 'object',
    additionalProperties: false,
    required: ['autonomiaKm', 'velocidadeMaxKmh'],
    properties: {
        potenciaW: inteiroOuNaoInformado,
        tipoBateria: { enum: TIPOS_DE_BATERIA },
        bateriaV: numeroOuNaoInformado,
        bateriaAh: numeroOuNaoInformado,
        autonomiaKm: inteiroPositivo,
        autonomiaTestadaKm: inteiroPositivo,
        velocidadeMaxKmh: inteiroPositivo,
        recargaHoras: numeroPositivo,
    },
} as const

const fichaCarro = {
    type: 'object',
    additionalProperties: false,
    required: ['motor', 'cambio', 'combustivel', 'portas'],
    properties: {
        motor: texto(30),
        cambio: { enum: ['manual', 'automatico'] },
        combustivel: { enum: ['flex', 'gasolina', 'etanol', 'diesel', 'hibrido', 'eletrico'] },
        portas: { type: 'integer', minimum: 2, maximum: 5 },
        finalPlaca: { type: 'string', pattern: '^[0-9]$' },
    },
} as const

// Moto usada tem a mesma ficha da moto nova; o que muda é a quilometragem, que vem fora da ficha
const FICHAS = { moto: fichaMoto, moto_usada: fichaMoto, bike_eletrica: fichaBikeEletrica, carro: fichaCarro }

export const CONDICOES = ['seminova', 'usada'] as const

// Moto usada precisa dizer se é seminova ou usada; as outras categorias não têm condição (null)
const condicaoConformeCategoria = {
    if: { properties: { categoria: { const: 'moto_usada' } } },
    then: { properties: { condicao: { enum: CONDICOES } } },
    else: { properties: { condicao: { type: 'null' } } },
} as const

// Bike elétrica aceita marca digitada ou nenhuma (null); nas outras a marca é obrigatória e vem da lista
const marcaConformeCategoria = {
    if: { properties: { categoria: { const: CATEGORIA_COM_MARCA_LIVRE } } },
    else: { required: ['marca'], properties: { marca: { enum: Object.keys(MARCAS) } } },
} as const

// A categoria escolhe o schema da ficha (if/then do JSON Schema)
const fichaConformeCategoria = Object.entries(FICHAS).map(([categoria, ficha]) => ({
    if: { properties: { categoria: { const: categoria } } },
    then: { properties: { fichaTecnica: ficha } },
}))

// ---------- Partes do veículo ----------

const publicId = { type: 'string', minLength: 1, maxLength: 200 } as const
const listaDePublicIds = { type: 'array', minItems: 1, maxItems: MAXIMO_DE_FOTOS_POR_COR, uniqueItems: true, items: publicId } as const
const hex = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } as const
const quantidade = { type: 'integer', minimum: 0 } as const

// Cor nova: nome, tom (hex), estoque e as fotos já enviadas ao Cloudinary. Sem foto, a cor não entra
const entradaCor = {
    type: 'object',
    additionalProperties: false,
    required: ['nome', 'hex', 'quantidade', 'fotos'],
    properties: { nome: texto(40), hex, quantidade, fotos: listaDePublicIds },
} as const

const camposDoVeiculo = {
    categoria: { enum: Object.keys(CATEGORIAS) },
    // O pattern exige pelo menos um caractere que não seja espaço
    marca: { ...textoOpcional(40), pattern: '\\S' },
    modelo: texto(80),
    versao: textoOpcional(80),
    ano: { type: 'integer', minimum: 1950, maximum: 2100 },
    km: { type: 'integer', minimum: 0, default: 0 },
    condicao: { type: ['string', 'null'], default: null },
    precoCentavos: inteiroPositivo,
    descricao: textoOpcional(5000),
    fichaTecnica: { type: 'object' },
} as const

const obrigatorios = ['categoria', 'modelo', 'ano', 'precoCentavos', 'fichaTecnica']

// ---------- Entradas ----------

// Omit em cada categoria da união, para manter o vínculo categoria ↔ ficha
type OmitirDeCada<T, Campos extends PropertyKey> = T extends unknown ? Omit<T, Campos> : never

export type EntradaCor = { nome: string, hex: string, quantidade: number, fotos: string[] }
export type AlteracaoCor = Partial<Omit<EntradaCor, 'fotos'>>
export type EdicaoVeiculo = OmitirDeCada<NovoVeiculo, 'slug' | 'precoPromocionalCentavos' | 'promocaoAte' | 'cores'>
// O anúncio nasce com UMA cor; as outras entram depois, uma por vez
export type EntradaVeiculo = EdicaoVeiculo & { cor: EntradaCor }
export type EntradaPromocao = { precoPromocionalCentavos: number, promocaoAte: string }
export type EntradaAssinatura = { categoria: Categoria }
export type ParamsId = { id: number }
export type ParamsCor = { id: number, corId: string }

const entradaVeiculo = {
    type: 'object',
    additionalProperties: false,
    required: [...obrigatorios, 'cor'],
    properties: { ...camposDoVeiculo, cor: entradaCor },
    allOf: [...fichaConformeCategoria, condicaoConformeCategoria, marcaConformeCategoria],
} as const

const edicaoVeiculo = {
    type: 'object',
    additionalProperties: false,
    required: obrigatorios,
    properties: camposDoVeiculo,
    allOf: [...fichaConformeCategoria, condicaoConformeCategoria, marcaConformeCategoria],
} as const

const alteracaoCor = {
    type: 'object',
    additionalProperties: false,
    minProperties: 1,
    properties: { nome: texto(40), hex, quantidade },
} as const

const entradaPromocao = {
    type: 'object',
    additionalProperties: false,
    required: ['precoPromocionalCentavos', 'promocaoAte'],
    properties: { precoPromocionalCentavos: inteiroPositivo, promocaoAte: dataHora },
} as const

const entradaAssinatura = {
    type: 'object',
    additionalProperties: false,
    required: ['categoria'],
    properties: { categoria: { enum: Object.keys(CATEGORIAS) } },
} as const

const entradaFoto = {
    type: 'object',
    additionalProperties: false,
    required: ['publicId'],
    properties: { publicId },
} as const

const entradaOrdemDasFotos = {
    type: 'object',
    additionalProperties: false,
    required: ['publicIds'],
    properties: { publicIds: listaDePublicIds },
} as const

const paramsId = {
    type: 'object',
    required: ['id'],
    properties: { id: inteiroPositivo },
} as const

const paramsCor = {
    type: 'object',
    required: ['id', 'corId'],
    properties: { id: inteiroPositivo, corId: { type: 'string', format: 'uuid' } },
} as const

const paginacao = {
    type: 'object',
    additionalProperties: false,
    properties: {
        pagina: { type: 'integer', minimum: 1, default: 1 },
        tamanho: { type: 'integer', minimum: 1, maximum: TAMANHO_MAXIMO_PAGINA, default: TAMANHO_PADRAO_PAGINA },
    },
} as const

const queryFoto = {
    type: 'object',
    additionalProperties: false,
    required: ['publicId'],
    properties: { publicId },
} as const

// ---------- Saídas ----------

const foto = {
    type: 'object',
    properties: { url: { type: 'string' }, publicId: { type: 'string' } },
} as const

const corDoPainel = {
    type: 'object',
    properties: {
        id: { type: 'string' },
        nome: { type: 'string' },
        hex: { type: 'string' },
        quantidade: { type: 'integer' },
        fotos: { type: 'array', items: foto },
    },
} as const

const veiculoDoPainel = {
    type: 'object',
    properties: {
        id: { type: 'integer' },
        slug: { type: 'string' },
        categoria: { type: 'string' },
        marca: { type: ['string', 'null'] },
        modelo: { type: 'string' },
        versao: { type: ['string', 'null'] },
        ano: { type: 'integer' },
        km: { type: 'integer' },
        condicao: { type: ['string', 'null'] },
        precoCentavos: { type: 'integer' },
        precoPromocionalCentavos: { type: ['integer', 'null'] },
        promocaoAte: { type: ['string', 'null'], format: 'date-time' },
        cores: { type: 'array', items: corDoPainel },
        disponivel: { type: 'boolean' },
        descricao: { type: ['string', 'null'] },
        fichaTecnica: { type: 'object', additionalProperties: true },
        criadoEm: dataHora,
        atualizadoEm: dataHora,
    },
} as const

const paginaDeVeiculos = {
    type: 'object',
    properties: {
        itens: { type: 'array', items: veiculoDoPainel },
        total: { type: 'integer' },
        pagina: { type: 'integer' },
        tamanho: { type: 'integer' },
    },
} as const

const assinaturaUpload = {
    type: 'object',
    properties: {
        cloudName: { type: 'string' },
        apiKey: { type: 'string' },
        timestamp: { type: 'integer' },
        publicId: { type: 'string' },
        pasta: { type: 'string' },
        formatosPermitidos: { type: 'string' },
        assinatura: { type: 'string' },
    },
} as const

const erros = { 400: mensagemDeErro, 404: mensagemDeErro, 409: mensagemDeErro, 422: mensagemDeErro }
const respostaVeiculo = { 200: veiculoDoPainel, ...erros }
const veiculoCriado = { 201: veiculoDoPainel, ...erros }

// ---------- Schemas por rota ----------

export const schemaListar = { querystring: paginacao, response: { 200: paginaDeVeiculos } }
export const schemaBuscar = { params: paramsId, response: respostaVeiculo }
export const schemaCadastrar = { body: entradaVeiculo, response: veiculoCriado }
export const schemaEditar = { params: paramsId, body: edicaoVeiculo, response: respostaVeiculo }
export const schemaExcluir = { params: paramsId, response: { 204: { type: 'null' }, ...erros } }
export const schemaPromocao = { params: paramsId, body: entradaPromocao, response: respostaVeiculo }
export const schemaRemoverPromocao = { params: paramsId, response: respostaVeiculo }
export const schemaAssinatura = { body: entradaAssinatura, response: { 200: assinaturaUpload, ...erros } }
export const schemaAdicionarCor = { params: paramsId, body: entradaCor, response: veiculoCriado }
export const schemaAlterarCor = { params: paramsCor, body: alteracaoCor, response: respostaVeiculo }
export const schemaRemoverCor = { params: paramsCor, response: respostaVeiculo }
export const schemaAdicionarFoto = { params: paramsCor, body: entradaFoto, response: veiculoCriado }
export const schemaOrdenarFotos = { params: paramsCor, body: entradaOrdemDasFotos, response: respostaVeiculo }
export const schemaRemoverFoto = { params: paramsCor, querystring: queryFoto, response: respostaVeiculo }
