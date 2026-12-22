// Tela inteira do anúncio (PADROES §9). Três jeitos de abrir:
// - novo: dados do modelo + a 1ª cor (nome, hex, estoque e fotos dela). Tudo vai junto num POST: nada fica "meio salvo".
// - editar: só os dados do modelo (PUT). Cores, estoque e fotos mudam pelo ⋮ > "Cores e estoque".
// - derivar: abre preenchido com um modelo existente, para cadastrar uma cor nova com as fotos dela.
//   Se só a cor é nova, ela entra no mesmo anúncio. Se QUALQUER dado do modelo mudou, vira um anúncio novo.
// Nenhuma cor entra sem foto. As fotos sobem antes ao Cloudinary, na pasta da categoria.
import { adicionarCor, buscarVeiculo, criarVeiculo, salvarVeiculo } from './api.js'
import {
  CAMPOS_DA_FICHA, CATEGORIAS, OUTRA_MARCA, aceitaMarcaLivre, ehUsado, marcasDaCategoria, nomeDaMarca, nomeDoVeiculo, normalizarMarca, temCondicao,
} from './catalogo.js'
import { criar, criarAmostra, enquantoEnvia, porId } from './dom.js'
import { montarCamposDaCor, montarGradeDeFotos } from './editor-de-cor.js'
import { subirFoto } from './fotos.js'
import { centavosParaCampo, lerCentavos } from './formato.js'

const formulario = porId('formulario')
const campos = formulario.elements
const erro = porId('erro-formulario')

let modo = 'novo'
let veiculo = null // editar: o anúncio aberto; derivar: o modelo de origem
let lerCor = () => null
let gradeDaCor = null
let aoTerminar = () => {}

const ehAnuncioNovo = () => modo === 'novo' || (modo === 'derivar' && mudouOModelo())

/** Título, texto do botão e o que salvar em cada jeito de abrir. */
const MODOS = {
  novo: {
    titulo: () => 'Novo veículo',
    botao: () => 'Publicar no site',
    salvar: async () => { await criarVeiculo({ ...lerEdicao(), cor: lerCorComFotos() }); return 'Veículo publicado.' },
  },
  editar: {
    titulo: () => nomeDoVeiculo(veiculo),
    botao: () => 'Salvar alterações',
    salvar: async () => { await salvarVeiculo(veiculo.id, lerEdicao()); return 'Alterações salvas.' },
  },
  derivar: {
    titulo: () => `Nova cor ou modelo a partir de ${nomeDoVeiculo(veiculo)}`,
    botao: () => ehAnuncioNovo() ? 'Publicar como anúncio novo' : 'Adicionar cor ao anúncio',
    salvar: async () => {
      if (ehAnuncioNovo()) {
        await criarVeiculo({ ...lerEdicao(), cor: lerCorComFotos() })
        return 'Publicado como anúncio novo.'
      }
      await adicionarCor(veiculo.id, lerCorNovaDoAnuncio())
      return 'Cor adicionada ao anúncio.'
    },
  },
}

// ---------- Campos do modelo ----------

const opcoesDeLista = (opcoes, escolhida) => Object.entries(opcoes).map(([valor, nome]) => criar('option', { value: valor, selected: valor === escolhida, texto: nome }))

function criarCampoDaFicha({ campo, rotulo, tipo, opcoes, opcional }, valor) {
  const nome = `ficha-${campo}`
  const entrada = tipo === 'lista'
    ? criar('select', { name: nome, required: !opcional }, [...(opcional ? [criar('option', { value: '', texto: 'Não informar' })] : []), ...opcoesDeLista(opcoes, valor)])
    : criar('input', { name: nome, required: !opcional, value: valor ?? '', inputmode: tipo === 'texto' ? null : 'decimal' })
  return criar('label', { class: 'field' }, [opcional ? `${rotulo} (opcional)` : rotulo, entrada])
}

const ficaSemMarca = () => aceitaMarcaLivre(campos.categoria.value) && campos['sem-marca'].checked

/** "Outro" abre o campo de digitar; "Não informar a marca" desabilita os dois. Campo desabilitado não trava o envio. */
function atualizarCamposDaMarca() {
  const digitaAMarca = campos.marca.value === OUTRA_MARCA
  campos.marca.disabled = ficaSemMarca()
  campos['outra-marca'].disabled = ficaSemMarca() || !digitaAMarca
  porId('campo-outra-marca').hidden = !digitaAMarca
  porId('campo-sem-marca').hidden = !aceitaMarcaLivre(campos.categoria.value)
}

/** Marcas da categoria e, só na bike elétrica, "Outro" no fim da lista. */
function mostrarMarcas(categoria, escolhida) {
  const marcas = marcasDaCategoria(categoria)
  campos.marca.replaceChildren(...opcoesDeLista(aceitaMarcaLivre(categoria) ? { ...marcas, [OUTRA_MARCA]: 'Outro' } : marcas, escolhida))
  atualizarCamposDaMarca()
}

/** Marca do anúncio salvo: da lista, digitada (abre em "Outro") ou não informada (caixa marcada). */
function preencherMarca({ categoria, marca }) {
  const foiDigitada = aceitaMarcaLivre(categoria) && marca !== null && !Object.hasOwn(marcasDaCategoria(categoria), marca)
  campos['sem-marca'].checked = marca === null
  campos['outra-marca'].value = foiDigitada ? nomeDaMarca(marca) : ''
  mostrarMarcas(categoria, foiDigitada ? OUTRA_MARCA : marca)
}

function lerMarca() {
  if (ficaSemMarca()) return null
  if (campos.marca.value !== OUTRA_MARCA) return campos.marca.value
  const marca = normalizarMarca(campos['outra-marca'].value)
  if (!marca) throw new Error('Digite a marca ou marque "Não informar a marca".')
  return marca
}

/** A ficha e as marcas mudam com a categoria; a quilometragem só aparece para usados (moto e carro) e a condição só para moto usada. */
function mostrarCamposDaCategoria(categoria, ficha = {}) {
  mostrarMarcas(categoria, campos.marca.value)
  porId('campos-ficha').replaceChildren(...CAMPOS_DA_FICHA[categoria].map((definicao) => criarCampoDaFicha(definicao, ficha[definicao.campo])))
  porId('campo-km').hidden = !ehUsado(categoria)
  porId('campo-condicao').hidden = !temCondicao(categoria)
}

const NUMERICOS = ['inteiro', 'decimal']

/** Ficha na ordem de CAMPOS_DA_FICHA, sem os campos vazios (a mesma forma para ler e para comparar). */
function fichaEmOrdem(categoria, lerValor) {
  return Object.fromEntries(CAMPOS_DA_FICHA[categoria]
    .map(({ campo, tipo }) => [campo, lerValor(campo, tipo)])
    .filter(([, valor]) => valor !== '' && valor !== null && valor !== undefined))
}

function lerFicha(categoria) {
  return fichaEmOrdem(categoria, (campo, tipo) => {
    const texto = campos[`ficha-${campo}`].value.trim().replace(',', '.')
    return NUMERICOS.includes(tipo) && texto !== '' ? Number(texto) : texto
  })
}

/** EdicaoVeiculo do contrato: os dados do modelo, sem as cores. */
function lerEdicao() {
  const categoria = campos.categoria.value
  const precoCentavos = lerCentavos(campos.preco.value)
  if (!(precoCentavos > 0)) throw new Error('Informe um preço maior que zero.')
  return {
    categoria,
    marca: lerMarca(),
    modelo: campos.modelo.value.trim(),
    versao: campos.versao.value.trim() || null,
    ano: Number(campos.ano.value),
    km: ehUsado(categoria) ? Number(campos.km.value) : 0,
    condicao: temCondicao(categoria) ? campos.condicao.value : null,
    precoCentavos,
    descricao: campos.descricao.value.trim() || null,
    fichaTecnica: lerFicha(categoria),
  }
}

/** Os mesmos dados, tirados de um anúncio salvo, para comparar com o que está na tela. */
const edicaoDe = (salvo) => ({
  categoria: salvo.categoria,
  marca: salvo.marca,
  modelo: salvo.modelo,
  versao: salvo.versao,
  ano: salvo.ano,
  km: salvo.km,
  condicao: salvo.condicao,
  precoCentavos: salvo.precoCentavos,
  descricao: salvo.descricao,
  fichaTecnica: fichaEmOrdem(salvo.categoria, (campo) => salvo.fichaTecnica[campo]),
})

/** Derivar: algum dado do modelo ficou diferente do modelo de origem? (preço inválido conta como mudança) */
function mudouOModelo() {
  try {
    return JSON.stringify(lerEdicao()) !== JSON.stringify(edicaoDe(veiculo))
  } catch {
    return true
  }
}

// ---------- Cor (nome, hex, estoque e fotos) ----------

function lerCorComFotos() {
  const fotos = gradeDaCor.fotos().map((foto) => foto.publicId)
  if (fotos.length === 0) throw new Error('Envie pelo menos uma foto desta cor. Nenhuma cor entra no site sem foto.')
  return { ...lerCor(), fotos }
}

/** Cor nova no mesmo anúncio: o nome não pode repetir uma cor que ele já tem (a API também confere). */
function lerCorNovaDoAnuncio() {
  const cor = lerCorComFotos()
  const repetida = veiculo.cores.find((existente) => existente.nome.toLowerCase() === cor.nome.toLowerCase())
  if (repetida) throw new Error(`Este anúncio já tem a cor ${repetida.nome}. Para repor o estoque, use o ⋮ > Cores e estoque.`)
  return cor
}

/** As fotos da cor nova ficam numa lista local até publicar. Com foto enviada, a categoria trava (a pasta é por categoria). */
function montarCorNova() {
  lerCor = montarCamposDaCor(porId('campos-da-cor'))
  gradeDaCor = montarGradeDeFotos(porId('fotos-da-cor'), {
    fotos: [],
    enviar: async (arquivo, atuais) => [...atuais, await subirFoto(campos.categoria.value, arquivo)],
    ordenar: async (publicIds, atuais) => publicIds.map((publicId) => atuais.find((foto) => foto.publicId === publicId)),
    remover: async (publicId, atuais) => atuais.filter((foto) => foto.publicId !== publicId),
    aoErrar: mostrarErro,
    aoMudar: travarCategoria,
  })
  travarCategoria([])
}

function travarCategoria(fotos) {
  const travada = modo === 'editar' || fotos.length > 0
  campos.categoria.disabled = travada
  porId('dica-categoria').hidden = !travada
  porId('dica-categoria').textContent = modo === 'editar'
    ? 'A categoria não muda depois de publicado. Para outra categoria, cadastre outro anúncio.'
    : 'Para trocar a categoria, remova as fotos desta cor (elas ficam guardadas na pasta da categoria).'
}

/** Derivar: diz antes de publicar se a cor entra no mesmo anúncio ou se vira um anúncio novo. */
function mostrarDestino() {
  if (modo !== 'derivar') return
  porId('destino-da-cor').textContent = ehAnuncioNovo()
    ? 'Você mudou dados do modelo: ao publicar, ele vira um anúncio novo no catálogo, com esta cor.'
    : 'Os dados são os do modelo de origem: esta cor entra no mesmo anúncio.'
  porId('salvar').textContent = MODOS.derivar.botao()
}

/** Edição: as cores salvas aparecem só para consulta (e os campos da cor nova saem, para não pedirem preenchimento). */
function mostrarCoresSalvas() {
  porId('campos-da-cor').replaceChildren()
  porId('fotos-da-cor').replaceChildren()
  porId('cores-salvas').replaceChildren(...veiculo.cores.map((cor) => criar('li', { class: 'saved-color' }, [
    criarAmostra(cor.hex),
    criar('strong', { texto: cor.nome }),
    criar('span', { texto: `${cor.quantidade} em estoque · ${cor.fotos.length} ${cor.fotos.length === 1 ? 'foto' : 'fotos'}` }),
  ])))
}

// ---------- Preencher ----------

function preencher() {
  formulario.reset()
  const categoria = veiculo?.categoria ?? 'moto'
  campos.categoria.replaceChildren(...opcoesDeLista(Object.fromEntries(Object.entries(CATEGORIAS).map(([chave, { nome }]) => [chave, nome])), categoria))
  campos.modelo.value = veiculo?.modelo ?? ''
  campos.versao.value = veiculo?.versao ?? ''
  campos.ano.value = veiculo?.ano ?? new Date().getFullYear()
  campos.km.value = veiculo?.km ?? 0
  campos.condicao.value = veiculo?.condicao ?? 'seminova'
  campos.preco.value = veiculo ? centavosParaCampo(veiculo.precoCentavos) : ''
  campos.descricao.value = veiculo?.descricao ?? ''
  mostrarCamposDaCategoria(categoria, veiculo?.fichaTecnica)
  if (veiculo) preencherMarca(veiculo)

  const comCorNova = modo !== 'editar'
  porId('cartao-cor').hidden = !comCorNova
  porId('cartao-cores-salvas').hidden = comCorNova
  porId('destino-da-cor').hidden = modo !== 'derivar'
  comCorNova ? montarCorNova() : mostrarCoresSalvas()
  travarCategoria([])

  porId('formulario-titulo').textContent = MODOS[modo].titulo()
  porId('salvar').textContent = MODOS[modo].botao()
  mostrarDestino()
}

// ---------- Salvar ----------

function mostrarErro(mensagem) {
  erro.textContent = mensagem ?? ''
  erro.hidden = !mensagem
  if (mensagem) erro.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

async function salvar(evento) {
  evento.preventDefault()
  if (!formulario.reportValidity()) return
  mostrarErro(null)
  try {
    const mensagem = await enquantoEnvia(formulario, { botao: porId('salvar'), texto: 'Salvando…' }, MODOS[modo].salvar)
    aoTerminar(mensagem)
  } catch (falha) {
    mostrarErro(falha.message)
  }
}

// ---------- Abrir e fechar ----------

/**
 * @param {number | null} id  null = novo veículo
 * @param {(mensagem: string | null) => void} terminar  volta para a lista, com o aviso quando houver
 * @param {{ derivar?: boolean }} [opcoes]  derivar: abre preenchido com o modelo `id` para cadastrar uma cor nova
 */
export async function abrirFormulario(id, terminar, { derivar = false } = {}) {
  aoTerminar = terminar
  modo = id ? (derivar ? 'derivar' : 'editar') : 'novo'
  veiculo = null
  mostrarErro(null)
  if (id) {
    try {
      veiculo = await buscarVeiculo(id)
    } catch (falha) {
      return mostrarErro(falha.message)
    }
  }
  preencher()
  porId('tela-lista').hidden = true
  porId('tela-formulario').hidden = false
  window.scrollTo({ top: 0 })
  const primeiroCampo = modo === 'derivar' ? formulario.querySelector('[name="cor-nome"]') : campos.modelo
  primeiroCampo.focus()
}

export function prepararFormulario() {
  formulario.addEventListener('submit', salvar)
  formulario.addEventListener('input', mostrarDestino)
  formulario.addEventListener('change', mostrarDestino)
  campos.categoria.addEventListener('change', () => mostrarCamposDaCategoria(campos.categoria.value))
  campos.marca.addEventListener('change', atualizarCamposDaMarca)
  campos['sem-marca'].addEventListener('change', atualizarCamposDaMarca)
  porId('cancelar').addEventListener('click', () => aoTerminar(null))
  porId('voltar-lista').addEventListener('click', () => aoTerminar(null))
}
