// Painel: só veículos (PADROES §9). Lista com foto, nome, categoria, preço, estoque por cor e o ⋮ de ações.
// Filtros (categoria e estoque) em chips + funil, como no celular. Sem sessão, volta para o login.
import { buscarSessao, listarVeiculos, sair } from './api.js'
import { CATEGORIAS, capaDoVeiculo, estaEsgotado, nomeDoVeiculo, promocaoVigente } from './catalogo.js'
import { criar, criarAmostra, criarFoto, icone, porId } from './dom.js'
import { formatarDiaMes, formatarPreco } from './formato.js'
import { abrirJanela, fecharJanela, prepararJanela } from './janela.js'
import { abrirAcoes, prepararAcoes } from './acoes.js'
import { abrirFormulario, prepararFormulario } from './formulario-veiculo.js'

const TAMANHO_DA_PAGINA = 50
const ESQUELETOS = 4
const TEMPO_DO_AVISO_MS = 5000

const FILTROS = {
  categoria: { todas: 'Todas as categorias', opcoes: Object.fromEntries(Object.entries(CATEGORIAS).map(([chave, { nome }]) => [chave, nome])) },
  estoque: { todas: 'Todo o estoque', opcoes: { com: 'Com estoque', esgotado: 'Esgotado' } },
}

/** Regra de cada opção de estoque. */
const PASSA_NO_ESTOQUE = {
  '': () => true,
  com: (veiculo) => !estaEsgotado(veiculo),
  esgotado: estaEsgotado,
}

let veiculos = []
let filtros = { categoria: '', estoque: '' }
let rascunho = { ...filtros }
let temporizadorDoAviso = null

// ---------- Carregar ----------

/** Busca todas as páginas: a loja tem poucos anúncios, e os filtros rodam aqui no navegador. */
async function buscarTodos() {
  const primeira = await listarVeiculos(1, TAMANHO_DA_PAGINA)
  const totalDePaginas = Math.ceil(primeira.total / TAMANHO_DA_PAGINA)
  const restantes = await Promise.all(Array.from({ length: totalDePaginas - 1 }, (_, indice) => listarVeiculos(indice + 2, TAMANHO_DA_PAGINA)))
  return [primeira, ...restantes].flatMap((pagina) => pagina.itens)
}

function mostrarEsqueletos() {
  const linha = () => criar('tr', { 'aria-hidden': 'true' }, [criar('td', { colspan: 4 }, [criar('div', { class: 'skeleton skeleton--row' })])])
  porId('linhas').replaceChildren(...Array.from({ length: ESQUELETOS }, linha))
  porId('cartoes').replaceChildren(...Array.from({ length: ESQUELETOS }, () => criar('li', { class: 'card vcard skeleton skeleton--card', 'aria-hidden': 'true' })))
}

async function carregar() {
  mostrarEsqueletos()
  porId('lista-vazia').hidden = true
  try {
    veiculos = await buscarTodos()
    mostrarLista()
  } catch (erro) {
    porId('linhas').replaceChildren()
    porId('cartoes').replaceChildren()
    mostrarVazio(erro.message, 'Tentar de novo', carregar)
  } finally {
    document.querySelector('main').setAttribute('aria-busy', 'false')
  }
}

// ---------- Lista ----------

function blocoDoPreco(veiculo) {
  const emPromocao = promocaoVigente(veiculo)
  return criar('span', { class: 'vrow__price' }, [
    criar('strong', { texto: formatarPreco(emPromocao ? veiculo.precoPromocionalCentavos : veiculo.precoCentavos) }),
    emPromocao && criar('span', { class: 'price-old', texto: formatarPreco(veiculo.precoCentavos) }),
    emPromocao && criar('span', { class: 'price-until', texto: `Promoção até ${formatarDiaMes(veiculo.promocaoAte)}` }),
  ])
}

/** "● Preta 2  ● Vermelha 0", ou o selo "Esgotado" quando todas as cores estão em 0. */
const blocoDoEstoque = (veiculo) => estaEsgotado(veiculo)
  ? criar('span', { class: 'status status--sold', texto: 'Esgotado' })
  : criar('span', { class: 'vrow__stock' }, veiculo.cores.map((cor) => criar('span', { class: 'stock-chip' }, [criarAmostra(cor.hex), `${cor.nome} ${cor.quantidade}`])))

/** 1 → "1 anúncio", 3 → "3 anúncios" */
const contar = (quantidade, singular, plural) => `${quantidade} ${quantidade === 1 ? singular : plural}`

function botaoDeAcoes(veiculo) {
  const botao = criar('button', { type: 'button', class: 'kebab', 'aria-haspopup': 'dialog', 'aria-label': `Ações de ${nomeDoVeiculo(veiculo)}` }, [icone('i-more-vertical')])
  botao.addEventListener('click', () => abrirAcoes(veiculo, { aoAlterar: aoAlterarVeiculo, aoEditar: editar, aoAdicionarCor: derivar }))
  return botao
}

function blocoDoNome(veiculo, classe) {
  return criar('span', { class: classe }, [
    criar('strong', { texto: nomeDoVeiculo(veiculo) }),
    criar('span', { texto: `${CATEGORIAS[veiculo.categoria].nome} · ${veiculo.ano}` }),
  ])
}

const criarLinha = (veiculo) => criar('tr', {}, [
  criar('td', {}, [criar('span', { class: 'vrow__who' }, [
    criar('span', { class: 'vrow__thumb' }, [criarFoto(capaDoVeiculo(veiculo), { width: 64, height: 48, loading: 'lazy' })]),
    blocoDoNome(veiculo, 'vrow__name'),
  ])]),
  criar('td', {}, [blocoDoPreco(veiculo)]),
  criar('td', {}, [blocoDoEstoque(veiculo)]),
  criar('td', {}, [botaoDeAcoes(veiculo)]),
])

const criarCartao = (veiculo) => criar('li', { class: 'card vcard' }, [
  criar('div', { class: 'vcard__top' }, [
    criar('span', { class: 'vcard__thumb' }, [criarFoto(capaDoVeiculo(veiculo), { width: 84, height: 64, loading: 'lazy' })]),
    criar('span', { class: 'vcard__info' }, [blocoDoNome(veiculo, 'vrow__name'), blocoDoPreco(veiculo)]),
    botaoDeAcoes(veiculo),
  ]),
  criar('div', { class: 'vcard__foot' }, [blocoDoEstoque(veiculo)]),
])

const filtrados = () => veiculos.filter((veiculo) => (!filtros.categoria || veiculo.categoria === filtros.categoria) && PASSA_NO_ESTOQUE[filtros.estoque](veiculo))

function mostrarVazio(texto, rotuloDaAcao, acao) {
  porId('lista-vazia').hidden = false
  porId('lista-vazia-texto').textContent = texto
  const botao = porId('lista-vazia-acao')
  botao.textContent = rotuloDaAcao
  botao.onclick = acao
}

function mostrarLista() {
  const lista = filtrados()
  const anunciosEsgotados = veiculos.filter(estaEsgotado).length
  porId('resumo').textContent = [
    contar(veiculos.length, 'anúncio', 'anúncios'),
    contar(anunciosEsgotados, 'esgotado', 'esgotados'),
  ].join(' · ')
  porId('linhas').replaceChildren(...lista.map(criarLinha))
  porId('cartoes').replaceChildren(...lista.map(criarCartao))
  porId('lista-vazia').hidden = lista.length > 0
  if (veiculos.length === 0) mostrarVazio('Nenhum veículo cadastrado ainda.', 'Cadastrar o primeiro', () => editar(null))
  else if (lista.length === 0) mostrarVazio('Nenhum veículo com esses filtros.', 'Limpar filtros', () => aplicarFiltros({ categoria: '', estoque: '' }))

  const nomes = Object.entries(filtros).map(([nome, valor]) => valor ? FILTROS[nome].opcoes[valor] : FILTROS[nome].todas)
  porId('chips-filtros').replaceChildren(...nomes.map((nome) => criar('li', { class: 'applied__chip', texto: nome })))
}

// ---------- Aviso discreto (role="status") ----------

function avisar(mensagem) {
  const aviso = porId('aviso')
  aviso.textContent = mensagem
  aviso.hidden = false
  clearTimeout(temporizadorDoAviso)
  temporizadorDoAviso = setTimeout(() => { aviso.hidden = true }, TEMPO_DO_AVISO_MS)
}

function aoAlterarVeiculo(mensagem) {
  avisar(mensagem)
  carregar()
}

// ---------- Formulário ----------

function voltarParaLista() {
  porId('tela-formulario').hidden = true
  porId('tela-lista').hidden = false
}

function aoFecharFormulario(mensagem) {
  if (mensagem) avisar(mensagem)
  voltarParaLista()
  carregar()
}

const editar = (id) => abrirFormulario(id, aoFecharFormulario)

/** Cadastro preenchido com um modelo existente: cor nova no mesmo anúncio, ou anúncio novo se mudar o modelo. */
const derivar = (id) => abrirFormulario(id, aoFecharFormulario, { derivar: true })

// ---------- Filtros ----------

function montarJanelaDeFiltros() {
  for (const [nome, { todas, opcoes }] of Object.entries(FILTROS)) {
    porId(`filtro-${nome}`).replaceChildren(...[['', todas], ...Object.entries(opcoes)].map(([valor, rotulo]) => {
      const chip = criar('button', { type: 'button', class: 'pill', 'aria-pressed': String(rascunho[nome] === valor), texto: rotulo })
      chip.addEventListener('click', () => {
        rascunho = { ...rascunho, [nome]: valor }
        montarJanelaDeFiltros()
      })
      return chip
    }))
  }
  const quantidade = veiculos.filter((veiculo) => (!rascunho.categoria || veiculo.categoria === rascunho.categoria) && PASSA_NO_ESTOQUE[rascunho.estoque](veiculo)).length
  porId('filtros-aplicar').textContent = `Ver ${quantidade} veículos`
}

function aplicarFiltros(novos) {
  filtros = { ...novos }
  mostrarLista()
}

// ---------- Adicionar modelo existente ----------

function mostrarModelosExistentes() {
  const busca = porId('existente-busca').value.trim().toLowerCase()
  const encontrados = veiculos.filter((veiculo) => nomeDoVeiculo(veiculo).toLowerCase().includes(busca))
  const itens = encontrados.map((veiculo) => {
    const botao = criar('button', { type: 'button', class: 'pick' }, [
      criar('span', { class: 'vrow__thumb' }, [criarFoto(capaDoVeiculo(veiculo), { width: 64, height: 48 })]),
      blocoDoNome(veiculo, 'vrow__name'),
      blocoDoEstoque(veiculo),
    ])
    botao.addEventListener('click', async () => {
      await fecharJanela(porId('janela-existente'))
      derivar(veiculo.id)
    })
    return criar('li', {}, [botao])
  })
  porId('existente-lista').replaceChildren(...(itens.length ? itens : [criar('li', { class: 'panel-empty', texto: 'Nenhum modelo encontrado.' })]))
}

// ---------- Início ----------

function prepararEventos() {
  porId('novo-veiculo').addEventListener('click', () => editar(null))
  porId('sair').addEventListener('click', async () => {
    await sair().catch(() => null)
    location.replace('./')
  })

  const janelaFiltros = porId('janela-filtros')
  prepararJanela(janelaFiltros)
  document.querySelectorAll('[data-abrir-filtros]').forEach((botao) => botao.addEventListener('click', () => {
    rascunho = { ...filtros }
    montarJanelaDeFiltros()
    abrirJanela(janelaFiltros)
  }))
  porId('filtros-limpar').addEventListener('click', () => {
    rascunho = { categoria: '', estoque: '' }
    montarJanelaDeFiltros()
  })
  porId('filtros-aplicar').addEventListener('click', async () => {
    await fecharJanela(janelaFiltros)
    aplicarFiltros(rascunho)
  })

  const janelaExistente = porId('janela-existente')
  prepararJanela(janelaExistente)
  porId('abrir-existente').addEventListener('click', () => {
    porId('existente-busca').value = ''
    mostrarModelosExistentes()
    abrirJanela(janelaExistente)
  })
  porId('existente-busca').addEventListener('input', mostrarModelosExistentes)

  prepararAcoes()
  prepararFormulario()
}

async function iniciar() {
  try {
    await buscarSessao()
  } catch {
    location.replace('./')
    return
  }
  prepararEventos()
  carregar()
}

iniciar()
