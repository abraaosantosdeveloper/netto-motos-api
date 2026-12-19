// Cópia de js/lib/dom.js do site (sem etapa de build, cada projeto tem a sua).
// Montagem segura de HTML: dados da API entram só por textContent e atributos, nunca por innerHTML.
// Referências: MDN Document.createElement, Node.textContent e Element.setAttribute.

const SVG = 'http://www.w3.org/2000/svg'

/**
 * criar('a', { class: 'btn', href: '/x', texto: 'Ver' }, [filho])
 * Atributo null, undefined ou false não é escrito; true vira atributo vazio.
 */
export function criar(tag, atributos = {}, filhos = []) {
  const elemento = document.createElement(tag)
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue
    if (nome === 'texto') elemento.textContent = String(valor)
    else elemento.setAttribute(nome, valor === true ? '' : String(valor))
  }
  elemento.append(...filhos.filter(Boolean))
  return elemento
}

/** Ícone do sprite: <svg class="icon"><use href="./img/sprite.svg#i-car"/></svg> */
export function icone(nome, tamanho = '') {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('class', `icon ${tamanho}`.trim())
  svg.setAttribute('aria-hidden', 'true')
  const uso = document.createElementNS(SVG, 'use')
  uso.setAttribute('href', `./img/sprite.svg#${nome}`)
  svg.append(uso)
  return svg
}

/** Aceita só https ou o próprio site. Nunca javascript: ou data: vindos da API. */
export function urlSegura(url) {
  try {
    const endereco = new URL(url, document.baseURI)
    return endereco.protocol === 'https:' || endereco.origin === location.origin ? endereco.href : '#'
  } catch {
    return '#'
  }
}

/** Imagem que troca para o marcador cinza se a foto falhar ao carregar. */
export function criarFoto(url, atributos = {}) {
  const MARCADOR = './img/placeholders/produto-4x3.svg'
  const foto = criar('img', { alt: '', decoding: 'async', ...atributos })
  foto.addEventListener('error', () => { foto.src = MARCADOR }, { once: true })
  foto.src = url ? urlSegura(url) : MARCADOR
  return foto
}

/** Bolinha com a cor cadastrada (hex). Vai por CSSOM, porque a CSP não aceita o atributo style no HTML. */
export function criarAmostra(hex) {
  const amostra = criar('span', { class: 'swatch', 'aria-hidden': 'true' })
  amostra.style.setProperty('--cor', hex)
  return amostra
}

export const porId = (id) => document.getElementById(id)

const segurarEsc = (evento) => evento.preventDefault()

/**
 * Envio em andamento (heurística de Nielsen: visibilidade do estado do sistema).
 * Mostra o spinner e o texto ("Salvando…") no botão apertado, tira os cliques da área (pointer-events) e
 * desativa os controles dela até a tarefa terminar, para ninguém enviar duas vezes.
 */
export async function enquantoEnvia(area, { botao, texto }, tarefa) {
  const conteudoDoBotao = [...botao.childNodes]
  const controles = [...area.querySelectorAll('button, input, select, textarea')].filter((controle) => !controle.disabled)
  controles.forEach((controle) => { controle.disabled = true })
  area.classList.add('is-sending')
  area.setAttribute('aria-busy', 'true')
  area.addEventListener('cancel', segurarEsc)
  botao.replaceChildren(icone('i-spinner', 'icon--sm icon--spin'), texto)
  try {
    return await tarefa()
  } finally {
    botao.replaceChildren(...conteudoDoBotao)
    controles.forEach((controle) => { controle.disabled = false })
    area.classList.remove('is-sending')
    area.removeAttribute('aria-busy')
    area.removeEventListener('cancel', segurarEsc)
  }
}
