// Uma cor do anúncio: nome, a cor no seletor visual (com o hex ao lado), quantidade e as fotos SÓ dela.
// Usado no cadastro (cor nova) e na janela de ações (cor já salva). Nenhuma cor existe sem foto.
// Seletor: <input type="color"> nativo (MDN: input type="color"), que abre a paleta de arrastar do sistema.
import { criar, criarFoto, icone } from './dom.js'
import { problemaDoArquivo } from './fotos.js'

const HEX_VALIDO = /^#[0-9a-f]{6}$/i
const COR_INICIAL = '#1b1f2a'
const LIMITE_DE_FOTOS = 15

/**
 * Monta os campos da cor dentro de `container` e devolve ler(), que confere e retorna { nome, hex, quantidade }.
 * @param {HTMLElement} container
 * @param {{ nome?: string, hex?: string, quantidade?: number }} [cor]
 */
export function montarCamposDaCor(container, cor = {}) {
  const nome = criar('input', { name: 'cor-nome', maxlength: 40, required: true, value: cor.nome ?? '', autocomplete: 'off' })
  const quantidade = criar('input', { name: 'cor-quantidade', type: 'number', min: 0, step: 1, required: true, value: cor.quantidade ?? 1 })
  const seletor = criar('input', { type: 'color', name: 'cor-seletor', class: 'color-pick__swatch', value: cor.hex ?? COR_INICIAL, 'aria-label': 'Escolher a cor na paleta' })
  const hex = criar('input', { name: 'cor-hex', maxlength: 7, required: true, value: cor.hex ?? COR_INICIAL, pattern: '#[0-9a-fA-F]{6}', spellcheck: 'false', 'aria-label': 'Código hex da cor' })

  // o seletor e o campo de texto mostram sempre a mesma cor
  seletor.addEventListener('input', () => { hex.value = seletor.value })
  hex.addEventListener('input', () => { if (HEX_VALIDO.test(hex.value)) seletor.value = hex.value.toLowerCase() })

  container.replaceChildren(
    criar('div', { class: 'grid-2' }, [
      criar('label', { class: 'field' }, ['Nome da cor', nome]),
      criar('label', { class: 'field' }, ['Quantidade em estoque', quantidade]),
    ]),
    criar('div', { class: 'field' }, [
      criar('span', { texto: 'Cor mostrada no site' }),
      criar('span', { class: 'color-pick' }, [seletor, hex]),
    ]),
  )

  return function ler() {
    const lida = { nome: nome.value.trim(), hex: hex.value.trim().toLowerCase(), quantidade: Number(quantidade.value) }
    if (lida.nome === '') throw new Error('Informe o nome da cor.')
    if (!HEX_VALIDO.test(lida.hex)) throw new Error('Escolha a cor na paleta (o código fica no formato #RRGGBB).')
    if (!Number.isInteger(lida.quantidade) || lida.quantidade < 0) throw new Error('A quantidade é um número inteiro, 0 ou mais.')
    return lida
  }
}

/** Nova ordem dos publicIds com a foto do `indice` trocada de lugar com a vizinha. */
function ordemTrocada(fotos, indice, sentido) {
  const ordem = fotos.map((foto) => foto.publicId)
  const [movida] = ordem.splice(indice, 1)
  ordem.splice(indice + sentido, 0, movida)
  return ordem
}

function criarBotaoDaFoto(rotulo, nomeDoIcone, acao) {
  const botao = criar('button', { type: 'button', class: 'icon-btn icon-btn--sm', 'aria-label': rotulo }, [icone(nomeDoIcone)])
  botao.addEventListener('click', acao)
  return botao
}

/**
 * Grade de fotos de uma cor. As ações vêm de fora: na cor nova, mexem numa lista local;
 * na cor salva, chamam a API. Cada ação recebe as fotos atuais e devolve a lista nova.
 * @param {HTMLUListElement} lista
 * @param {{
 *   fotos: { publicId: string, url: string }[],
 *   enviar: (arquivo: File, atuais: object[]) => Promise<object[]>,
 *   ordenar: (publicIds: string[], atuais: object[]) => Promise<object[]>,
 *   remover: (publicId: string, atuais: object[]) => Promise<object[]>,
 *   aoErrar: (mensagem: string) => void,
 *   aoMudar?: (fotos: object[]) => void,
 *   manterUmaFoto?: boolean,
 * }} opcoes  manterUmaFoto: a cor salva não pode ficar sem foto (a API recusa a última)
 */
export function montarGradeDeFotos(lista, opcoes) {
  let fotos = [...opcoes.fotos]
  const entrada = criar('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, hidden: true })

  async function atualizar(acao) {
    try {
      fotos = await acao()
      opcoes.aoMudar?.(fotos)
    } catch (falha) {
      opcoes.aoErrar(falha.message)
    }
    desenhar()
  }

  function desenhar() {
    const podeRemover = !opcoes.manterUmaFoto || fotos.length > 1
    const itens = fotos.map((foto, indice) => criar('li', { class: 'photo-tile' }, [
      criarFoto(foto.url, { width: 160, height: 120, loading: 'lazy' }),
      indice === 0 && criar('span', { class: 'photo-tile__cover', texto: 'Capa' }),
      criar('span', { class: 'photo-tile__actions' }, [
        indice > 0 && criarBotaoDaFoto('Mover para a esquerda', 'i-chevron-left', () => atualizar(() => opcoes.ordenar(ordemTrocada(fotos, indice, -1), fotos))),
        indice < fotos.length - 1 && criarBotaoDaFoto('Mover para a direita', 'i-chevron-right', () => atualizar(() => opcoes.ordenar(ordemTrocada(fotos, indice, 1), fotos))),
        podeRemover && criarBotaoDaFoto('Remover foto', 'i-trash', () => atualizar(() => opcoes.remover(foto.publicId, fotos))),
      ]),
    ]))
    const adicionar = criar('button', { type: 'button', class: 'photo-add', hidden: fotos.length >= LIMITE_DE_FOTOS }, [icone('i-image'), 'Adicionar'])
    adicionar.addEventListener('click', () => entrada.click())
    lista.replaceChildren(...itens, criar('li', {}, [adicionar, entrada]))
  }

  // sobe uma por vez, mostrando "Enviando…" no lugar de cada foto
  entrada.addEventListener('change', async () => {
    const arquivos = [...entrada.files]
    entrada.value = ''
    const problemas = arquivos.map(problemaDoArquivo).filter(Boolean)
    if (problemas.length) opcoes.aoErrar(problemas.join(' '))
    for (const arquivo of arquivos.filter((escolhido) => !problemaDoArquivo(escolhido)).slice(0, LIMITE_DE_FOTOS - fotos.length)) {
      lista.lastElementChild.before(criar('li', { class: 'photo-tile skeleton', 'aria-live': 'polite', texto: 'Enviando…' }))
      await atualizar(() => opcoes.enviar(arquivo, fotos))
    }
  })

  desenhar()
  return { fotos: () => fotos }
}
