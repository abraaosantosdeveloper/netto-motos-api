// Listas fixas do painel: categorias, marcas e os campos da ficha técnica de cada categoria.
// Precisam bater com src/modules/veiculos/categorias.ts e com os schemas da API (campo a mais = 400).

// usado: true mostra a quilometragem no cadastro (seminovo tem km; novo sai com 0)
export const CATEGORIAS = {
  moto: { nome: 'Moto nova', usado: false },
  moto_usada: { nome: 'Moto usada', usado: true },
  bike_eletrica: { nome: 'Bike elétrica', usado: false },
  carro: { nome: 'Carro usado', usado: true },
}

export const ehUsado = (categoria) => CATEGORIAS[categoria].usado

/** Só moto usada diz se é seminova ou usada (a API recusa condição nas outras categorias). */
export const temCondicao = (categoria) => categoria === 'moto_usada'

export const MARCAS = {
  shineray: 'Shineray',
  honda: 'Honda',
  yamaha: 'Yamaha',
  bajaj: 'Bajaj',
  avelloz: 'Avelloz',
  chevrolet: 'Chevrolet',
  volkswagen: 'Volkswagen',
  fiat: 'Fiat',
  ford: 'Ford',
  renault: 'Renault',
  toyota: 'Toyota',
  hyundai: 'Hyundai',
  jeep: 'Jeep',
  peugeot: 'Peugeot',
  nissan: 'Nissan',
}

/**
 * Marcas que aparecem no cadastro para cada categoria. Para mudar o que a loja vende, ajuste só esta lista.
 * Motos: confirmar com o cliente se trabalha com Honda e Yamaha (14/12, por enquanto ficam).
 */
export const MARCAS_POR_CATEGORIA = {
  moto: ['shineray', 'honda', 'yamaha', 'bajaj', 'avelloz'],
  moto_usada: ['shineray', 'honda', 'yamaha', 'bajaj', 'avelloz'],
  bike_eletrica: ['shineray', 'avelloz'],
  carro: ['chevrolet', 'volkswagen', 'fiat', 'ford', 'renault', 'toyota', 'hyundai', 'jeep', 'peugeot', 'nissan', 'honda'],
}

/** { slug: nome } só das marcas da categoria, na ordem da lista acima. */
export const marcasDaCategoria = (categoria) => Object.fromEntries(MARCAS_POR_CATEGORIA[categoria].map((slug) => [slug, MARCAS[slug]]))

/** Só bike elétrica aceita "Outro" (marca digitada) ou ficar sem marca (a API recusa nas outras categorias). */
export const aceitaMarcaLivre = (categoria) => categoria === 'bike_eletrica'

/** Valor da opção "Outro" na lista de marcas. Nunca vai para a API: quem vai é o texto digitado. */
export const OUTRA_MARCA = 'outro'

const mesmoTexto = (a, b) => a.toLowerCase() === b.toLowerCase()

/** A mesma regra da API: marca da lista digitada à mão ("Honda") vira o slug dela; as outras ficam como foram digitadas. */
export function normalizarMarca(texto) {
  const digitada = texto.trim().replace(/\s+/g, ' ')
  return Object.keys(MARCAS).find((slug) => mesmoTexto(slug, digitada) || mesmoTexto(MARCAS[slug], digitada)) ?? digitada
}

const COMBUSTIVEIS_DA_MOTO = { gasolina: 'Gasolina', flex: 'Flex' }
const COMBUSTIVEIS_DO_CARRO = { flex: 'Flex', gasolina: 'Gasolina', etanol: 'Etanol', diesel: 'Diesel', hibrido: 'Híbrido', eletrico: 'Elétrico' }
const PARTIDAS = { eletrica: 'Elétrica', pedal: 'Pedal', eletrica_e_pedal: 'Elétrica e pedal' }
const CAMBIOS = { manual: 'Manual', automatico: 'Automático' }
const TIPOS_DE_BATERIA = { litio: 'Lítio', litio_ferro_fosfato: 'Lítio ferro-fosfato (LiFePO4)', chumbo_acido: 'Chumbo-ácido', grafeno: 'Grafeno', niquel: 'Níquel (NiMH)', outro: 'Outro' }

const CAMPOS_DA_MOTO = [
  { campo: 'cilindradaCc', rotulo: 'Cilindrada (cc)', tipo: 'decimal' },
  { campo: 'potenciaCv', rotulo: 'Potência (cv)', tipo: 'decimal' },
  { campo: 'combustivel', rotulo: 'Combustível', tipo: 'lista', opcoes: COMBUSTIVEIS_DA_MOTO },
  { campo: 'partida', rotulo: 'Partida', tipo: 'lista', opcoes: PARTIDAS },
  { campo: 'tanqueLitros', rotulo: 'Tanque (litros)', tipo: 'decimal' },
]

/**
 * Campos da ficha de cada categoria (moto nova e usada têm a mesma ficha).
 * tipo: 'inteiro' | 'decimal' | 'texto' | 'lista'. Campo sem "opcional" é obrigatório.
 */
export const CAMPOS_DA_FICHA = {
  moto: CAMPOS_DA_MOTO,
  moto_usada: CAMPOS_DA_MOTO,
  bike_eletrica: [
    { campo: 'potenciaW', rotulo: 'Motor (W)', tipo: 'inteiro', opcional: true },
    { campo: 'tipoBateria', rotulo: 'Tipo de bateria', tipo: 'lista', opcoes: TIPOS_DE_BATERIA, opcional: true },
    { campo: 'bateriaV', rotulo: 'Bateria (V)', tipo: 'decimal', opcional: true },
    { campo: 'bateriaAh', rotulo: 'Bateria (Ah)', tipo: 'decimal', opcional: true },
    { campo: 'autonomiaKm', rotulo: 'Autonomia (manual, km)', tipo: 'inteiro' },
    { campo: 'autonomiaTestadaKm', rotulo: 'Autonomia testada (km)', tipo: 'inteiro', opcional: true },
    { campo: 'velocidadeMaxKmh', rotulo: 'Velocidade máxima (km/h)', tipo: 'inteiro' },
    { campo: 'recargaHoras', rotulo: 'Recarga (horas)', tipo: 'decimal', opcional: true },
  ],
  carro: [
    { campo: 'motor', rotulo: 'Motor (ex.: 1.6 16V)', tipo: 'texto' },
    { campo: 'cambio', rotulo: 'Câmbio', tipo: 'lista', opcoes: CAMBIOS },
    { campo: 'combustivel', rotulo: 'Combustível', tipo: 'lista', opcoes: COMBUSTIVEIS_DO_CARRO },
    { campo: 'portas', rotulo: 'Portas', tipo: 'inteiro' },
    { campo: 'finalPlaca', rotulo: 'Final da placa', tipo: 'texto', opcional: true },
  ],
}

/** Marca digitada aparece como foi escrita; sem marca, null. */
export const nomeDaMarca = (slug) => MARCAS[slug] ?? slug

/** "Shineray Jet 125 SS" (sem marca, só modelo e versão) */
export const nomeDoVeiculo = (veiculo) => [nomeDaMarca(veiculo.marca), veiculo.modelo, veiculo.versao].filter(Boolean).join(' ')

export const totalEmEstoque = (veiculo) => veiculo.cores.reduce((total, cor) => total + cor.quantidade, 0)

/** Esgotado só quando todas as cores estão em 0 (é quando o anúncio sai do site). */
export const estaEsgotado = (veiculo) => totalEmEstoque(veiculo) === 0

/** A promoção vale enquanto promocaoAte está no futuro. */
export const promocaoVigente = (veiculo) => veiculo.precoPromocionalCentavos !== null && new Date(veiculo.promocaoAte) > new Date()

/** Capa da lista: a 1ª foto da 1ª cor com estoque (a mesma regra da vitrine), ou da 1ª cor. */
export const capaDoVeiculo = (veiculo) => (veiculo.cores.find((cor) => cor.quantidade > 0) ?? veiculo.cores[0])?.fotos[0]?.url
