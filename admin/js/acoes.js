// Janela de ações do veículo (PADROES §4): o ⋮ abre o menu, e cada ação vira uma etapa na mesma janela.
// Nunca janela sobre janela: "←" volta à etapa anterior.
// Cores: a lista ajusta o estoque; cada cor abre a etapa dela (nome, hex e fotos só dela).
import {
  alterarCor, excluirVeiculo, ordenarFotosDaCor, registrarFotoDaCor, removerCor, removerFotoDaCor, removerPromocao, salvarPromocao,
} from './api.js'
import { CATEGORIAS, capaDoVeiculo, nomeDoVeiculo, promocaoVigente } from './catalogo.js'
import { criar, criarAmostra, criarFoto, enquantoEnvia, porId } from './dom.js'
import { montarCamposDaCor, montarGradeDeFotos } from './editor-de-cor.js'
import { subirFoto } from './fotos.js'
import { centavosParaCampo, fimDoDiaEmIso, formatarDiaMes, formatarPreco, lerCentavos } from './formato.js'
import { abrirJanela, fecharJanela, prepararJanela } from './janela.js'

const ENDERECO_DO_SITE = 'https://nettomotos.com.br'
const TITULOS_DAS_ETAPAS = { menu: 'Ações', promocao: 'Promoção', cores: 'Cores e estoque', cor: 'Cor', 'remover-cor': 'Remover cor', excluir: 'Excluir anúncio' }
/** Para onde a seta "←" leva em cada etapa. */
const ETAPA_ANTERIOR = { promocao: 'menu', cores: 'menu', excluir: 'menu', cor: 'cores', 'remover-cor': 'cor' }
const ROTULOS_DO_DESCONTO = { preco: 'Novo preço (R$)', porcentagem: 'Desconto (%)', valor: 'Desconto (R$)' }

/** Preço promocional em centavos para cada tipo de desconto. */
const CALCULAR_PRECO_PROMOCIONAL = {
  preco: (normal, texto) => lerCentavos(texto),
  porcentagem: (normal, texto) => Math.round(normal * (1 - Number(texto.replace(',', '.')) / 100)),
  valor: (normal, texto) => normal - lerCentavos(texto),
}

const janela = porId('janela-acoes')
const formularioPromocao = porId('formulario-promocao')

let veiculo = null
let etapaAtual = 'menu'
let corAberta = null
let lerCorAberta = () => null
let fotosMudaram = false
let aoAlterar = () => {}
let aoEditar = () => {}
let aoAdicionarCor = () => {}

// ---------- Etapas ----------

/** O que cada etapa monta ao aparecer. */
const AO_ENTRAR = {
  promocao: () => prepararEtapaPromocao(),
  cores: () => montarListaDeEstoque(),
  cor: () => montarEtapaDaCor(),
  'remover-cor': () => { porId('remover-cor-texto').textContent = `A cor ${corAberta.nome} e as fotos dela serão apagadas. Isso não pode ser desfeito.` },
}

function irPara(etapa) {
  etapaAtual = etapa
  janela.querySelectorAll('[data-etapa]').forEach((bloco) => { bloco.hidden = bloco.dataset.etapa !== etapa })
  porId('acoes-titulo').textContent = etapa === 'cor' ? `Cor ${corAberta.nome}` : TITULOS_DAS_ETAPAS[etapa]
  porId('acoes-voltar').hidden = etapa === 'menu'
  mostrarErro(null)
  AO_ENTRAR[etapa]?.()
}

function mostrarErro(mensagem) {
  porId('erro-acoes').textContent = mensagem ?? ''
  porId('erro-acoes').hidden = !mensagem
}

/** Salva na API; deu certo → a janela desce e só então a lista mostra o aviso (PADROES §3). */
// botao = o que o usuário apertou; ele mostra o spinner e a janela inteira fica travada
async function concluir(acao, aviso, { botao, texto = 'Salvando…' }) {
  try {
    await enquantoEnvia(janela, { botao, texto }, acao)
  } catch (falha) {
    mostrarErro(falha.message)
    return
  }
  fotosMudaram = false
  await fecharJanela(janela)
  aoAlterar(aviso)
}

// ---------- Cores e estoque ----------

/** Uma linha por cor: bolinha, nome, fotos, quantidade e o botão que abre a etapa da cor. */
function montarListaDeEstoque() {
  porId('janela-cores').replaceChildren(...veiculo.cores.map((cor) => {
    const abrir = criar('button', { type: 'button', class: 'btn btn--link', 'aria-label': `Editar a cor ${cor.nome} e as fotos dela`, texto: 'Editar' })
    abrir.addEventListener('click', () => {
      corAberta = cor
      irPara('cor')
    })
    return criar('li', { class: 'stock-row' }, [
      criarAmostra(cor.hex),
      criar('span', { class: 'stock-row__name' }, [
        criar('strong', { texto: cor.nome }),
        criar('span', { texto: cor.fotos.length === 1 ? '1 foto' : `${cor.fotos.length} fotos` }),
      ]),
      criar('label', { class: 'field stock-row__qty' }, [
        criar('span', { class: 'sr-only', texto: `Quantidade da cor ${cor.nome}` }),
        criar('input', { type: 'number', min: 0, step: 1, required: true, value: cor.quantidade, 'data-cor-id': cor.id }),
      ]),
      abrir,
    ])
  }))
}

/** Só as cores cuja quantidade mudou viram PATCH, uma por vez. */
async function salvarEstoque() {
  const campos = [...porId('janela-cores').querySelectorAll('[data-cor-id]')]
  const mudancas = campos
    .map((campo) => ({ corId: campo.dataset.corId, quantidade: Number(campo.value) }))
    .filter(({ corId, quantidade }) => veiculo.cores.find((cor) => cor.id === corId).quantidade !== quantidade)
  if (mudancas.some(({ quantidade }) => !Number.isInteger(quantidade) || quantidade < 0)) throw new Error('A quantidade é um número inteiro, 0 ou mais.')
  for (const { corId, quantidade } of mudancas) veiculo = await alterarCor(veiculo.id, corId, { quantidade })
}

const fotosDaCor = (atualizado) => atualizado.cores.find((cor) => cor.id === corAberta.id).fotos

/** Etapa da cor: nome, hex e quantidade salvam no botão; as fotos salvam na hora (e nunca ficam em 0). */
function montarEtapaDaCor() {
  lerCorAberta = montarCamposDaCor(porId('janela-campos-da-cor'), corAberta)
  porId('acoes-remover-cor').hidden = veiculo.cores.length === 1
  const aplicar = async (pedido) => {
    veiculo = await pedido
    fotosMudaram = true
    return fotosDaCor(veiculo)
  }
  montarGradeDeFotos(porId('janela-fotos-da-cor'), {
    fotos: corAberta.fotos,
    enviar: async (arquivo) => {
      const { publicId } = await subirFoto(veiculo.categoria, arquivo)
      return aplicar(registrarFotoDaCor(veiculo.id, corAberta.id, publicId))
    },
    ordenar: (publicIds) => aplicar(ordenarFotosDaCor(veiculo.id, corAberta.id, publicIds)),
    remover: (publicId) => aplicar(removerFotoDaCor(veiculo.id, corAberta.id, publicId)),
    aoErrar: mostrarErro,
    manterUmaFoto: true,
  })
}

/** Manda só o que mudou em nome, hex e quantidade. */
async function salvarCorAberta() {
  const lida = lerCorAberta()
  const mudancas = Object.fromEntries(Object.entries(lida).filter(([campo, valor]) => corAberta[campo] !== valor))
  if (Object.keys(mudancas).length) await alterarCor(veiculo.id, corAberta.id, mudancas)
}

// ---------- Promoção ----------

function precoPromocional() {
  const { tipo, valor } = formularioPromocao.elements
  return CALCULAR_PRECO_PROMOCIONAL[tipo.value](veiculo.precoCentavos, valor.value)
}

function mostrarPrevia() {
  const { tipo } = formularioPromocao.elements
  porId('promocao-rotulo-valor').textContent = ROTULOS_DO_DESCONTO[tipo.value]
  const preco = precoPromocional()
  const valido = preco > 0 && preco < veiculo.precoCentavos
  porId('promocao-previa').textContent = valido ? formatarPreco(preco) : '—'
  porId('promocao-previa-antigo').textContent = valido ? formatarPreco(veiculo.precoCentavos) : ''
}

function prepararEtapaPromocao() {
  formularioPromocao.reset()
  const { valor, termina } = formularioPromocao.elements
  const vigente = promocaoVigente(veiculo)
  valor.value = vigente ? centavosParaCampo(veiculo.precoPromocionalCentavos) : ''
  termina.min = new Date().toISOString().slice(0, 10)
  termina.value = vigente ? new Date(veiculo.promocaoAte).toISOString().slice(0, 10) : ''
  porId('remover-promocao').hidden = !vigente
  porId('promocao-preco-normal').textContent = `Preço normal: ${formatarPreco(veiculo.precoCentavos)}`
  mostrarPrevia()
}

// ---------- Abrir ----------

/**
 * @param {object} veiculoEscolhido  linha da lista
 * @param {{ etapa?: string, aoAlterar: (aviso: string) => void, aoEditar: (id: number) => void, aoAdicionarCor: (id: number) => void }} opcoes
 */
export function abrirAcoes(veiculoEscolhido, opcoes) {
  veiculo = veiculoEscolhido
  aoAlterar = opcoes.aoAlterar
  aoEditar = opcoes.aoEditar
  aoAdicionarCor = opcoes.aoAdicionarCor
  fotosMudaram = false

  porId('acoes-foto').replaceChildren(criarFoto(capaDoVeiculo(veiculo), { width: 56, height: 42 }))
  porId('acoes-nome').textContent = nomeDoVeiculo(veiculo)
  porId('acoes-apoio').textContent = `${CATEGORIAS[veiculo.categoria].nome} · ${formatarPreco(veiculo.precoCentavos)}`
  porId('acoes-rotulo-promocao').textContent = promocaoVigente(veiculo) ? `Promoção até ${formatarDiaMes(veiculo.promocaoAte)}` : 'Colocar em promoção'
  porId('acoes-ver-no-site').href = `${ENDERECO_DO_SITE}/veiculo.html?slug=${encodeURIComponent(veiculo.slug)}`
  porId('acoes-ver-no-site').hidden = !veiculo.disponivel

  irPara(opcoes.etapa ?? 'menu')
  abrirJanela(janela)
}

export function prepararAcoes() {
  prepararJanela(janela)
  porId('acoes-voltar').addEventListener('click', () => irPara(ETAPA_ANTERIOR[etapaAtual]))
  // foto enviada ou removida já está salva: ao fechar pelo ×, a lista recarrega depois que a janela saiu
  janela.addEventListener('close', () => {
    if (!fotosMudaram) return
    fotosMudaram = false
    aoAlterar('Fotos atualizadas.')
  })

  janela.querySelectorAll('[data-ir]').forEach((botao) => botao.addEventListener('click', async () => {
    if (botao.dataset.ir !== 'editar') return irPara(botao.dataset.ir)
    await fecharJanela(janela)
    aoEditar(veiculo.id)
  }))

  formularioPromocao.addEventListener('input', mostrarPrevia)
  formularioPromocao.addEventListener('submit', (evento) => {
    evento.preventDefault()
    if (!formularioPromocao.reportValidity()) return
    const promocao = { precoPromocionalCentavos: precoPromocional(), promocaoAte: fimDoDiaEmIso(formularioPromocao.elements.termina.value) }
    concluir(() => salvarPromocao(veiculo.id, promocao), 'Promoção salva.', { botao: evento.submitter })
  })
  porId('remover-promocao').addEventListener('click', (evento) => concluir(() => removerPromocao(veiculo.id), 'Promoção removida.', { botao: evento.currentTarget, texto: 'Removendo…' }))

  porId('formulario-estoque').addEventListener('submit', (evento) => {
    evento.preventDefault()
    concluir(salvarEstoque, 'Estoque salvo.', { botao: evento.submitter })
  })
  // cor nova = cadastro preenchido com este modelo (a cor precisa das fotos dela)
  porId('acoes-adicionar-cor').addEventListener('click', async () => {
    await fecharJanela(janela)
    aoAdicionarCor(veiculo.id)
  })
  porId('formulario-cor').addEventListener('submit', (evento) => {
    evento.preventDefault()
    concluir(salvarCorAberta, `Cor ${corAberta.nome} salva.`, { botao: evento.submitter })
  })
  porId('confirmar-remover-cor').addEventListener('click', (evento) => concluir(() => removerCor(veiculo.id, corAberta.id), `Cor ${corAberta.nome} removida.`, { botao: evento.currentTarget, texto: 'Removendo…' }))

  porId('confirmar-exclusao').addEventListener('click', (evento) => concluir(() => excluirVeiculo(veiculo.id), 'Anúncio excluído.', { botao: evento.currentTarget, texto: 'Excluindo…' }))
}
