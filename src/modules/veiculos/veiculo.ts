// Os campos da ficha são opcionais enquanto as fichas reais da Shineray não chegam (GUIA §4.1)
export type FichaMoto = {
    cilindradaCc?: number
    potenciaCv?: number
    combustivel?: 'gasolina' | 'flex'
    cambio?: string
    partida?: 'eletrica' | 'pedal' | 'eletrica_e_pedal'
    tanqueLitros?: number
}

export type TipoDeBateria = 'litio' | 'litio_ferro_fosfato' | 'chumbo_acido' | 'grafeno' | 'niquel' | 'outro'

// potência, tipo, volts e amperes da bateria são opcionais; 0 = não informado (o site não mostra)
export type FichaBikeEletrica = {
    potenciaW?: number
    tipoBateria?: TipoDeBateria
    bateriaV?: number
    bateriaAh?: number
    // autonomiaKm é a do manual do fabricante; autonomiaTestadaKm, a medida pela loja (opcional)
    autonomiaKm?: number
    autonomiaTestadaKm?: number
    velocidadeMaxKmh?: number
    recargaHoras?: number
}

export type FichaCarro = {
    motor?: string
    cambio?: 'manual' | 'automatico'
    combustivel?: 'flex' | 'gasolina' | 'etanol' | 'diesel' | 'hibrido' | 'eletrico'
    portas?: number
    // Só o último dígito, nunca a placa inteira
    finalPlaca?: string
}

export type Foto = {
    url: string
    publicId: string
}

// Cada cor tem estoque e fotos próprias; nenhuma cor existe sem foto (CHECK no banco)
export type Cor = {
    id: string
    nome: string
    hex: string
    quantidade: number
    fotos: Foto[]
}

// Só moto usada tem condição; nas outras categorias fica null
export type Condicao = 'seminova' | 'usada'

type Base = {
    id: number
    slug: string
    // Slug da lista de marcas; em bike elétrica também pode ser um nome digitado ou null (não informada)
    marca: string | null
    modelo: string
    versao: string | null
    ano: number
    km: number
    condicao: Condicao | null
    precoCentavos: number
    precoPromocionalCentavos: number | null
    promocaoAte: Date | null
    cores: Cor[]
    disponivel: boolean
    descricao: string | null
    criadoEm: Date
    atualizadoEm: Date
}

export type Veiculo =
    | Base & { categoria: 'moto', fichaTecnica: FichaMoto }
    | Base & { categoria: 'moto_usada', fichaTecnica: FichaMoto }
    | Base & { categoria: 'bike_eletrica', fichaTecnica: FichaBikeEletrica }
    | Base & { categoria: 'carro', fichaTecnica: FichaCarro }

export type FichaTecnica = Veiculo['fichaTecnica']

// Omit aplicado a cada categoria da união, para não perder o vínculo categoria ↔ ficha
type OmitirDeCada<T, Campos extends PropertyKey> = T extends unknown ? Omit<T, Campos> : never

// O que o painel envia: o banco gera id, disponivel e datas
export type NovoVeiculo = OmitirDeCada<Veiculo, 'id' | 'disponivel' | 'criadoEm' | 'atualizadoEm'>

export type Promocao = Pick<Base, 'precoPromocionalCentavos' | 'promocaoAte'>
