// Cliente da API do painel. O painel é servido pela própria API (mesma origem), então o cookie de sessão
// __Host-nm_admin (HttpOnly, SameSite=Strict) vai sozinho com credentials: 'same-origin'. O JS nunca o lê.
// Erros chegam como { mensagem } em português.

const MENSAGEM_SEM_CONEXAO = 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
const MENSAGEM_PADRAO = 'Algo deu errado. Tente de novo em instantes.'
const TEMPO_LIMITE_MS = 15000

export class ErroDaApi extends Error {
  constructor(status, mensagem, esperarSegundos = null) {
    super(mensagem)
    this.name = 'ErroDaApi'
    this.status = status
    this.esperarSegundos = esperarSegundos
  }
}

/**
 * @param {string} metodo
 * @param {string} caminho  a partir de /api/admin ("/veiculos/3")
 * @param {{ corpo?: unknown, voltarAoLoginSem401?: boolean }} [opcoes]
 */
async function pedir(metodo, caminho, { corpo, voltarAoLoginSem401 = true } = {}) {
  const cabecalhos = { Accept: 'application/json' }
  if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json'

  let resposta
  try {
    resposta = await fetch(`/api/admin${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    })
  } catch {
    throw new ErroDaApi(0, MENSAGEM_SEM_CONEXAO)
  }

  // sessão vencida no meio do uso: volta para o login
  if (resposta.status === 401 && voltarAoLoginSem401) location.assign('./')

  const dados = resposta.status === 204 ? null : await resposta.json().catch(() => ({}))
  if (resposta.ok) return dados

  const esperar = Number(resposta.headers.get('Retry-After')) || null
  throw new ErroDaApi(resposta.status, dados?.mensagem ?? MENSAGEM_PADRAO, esperar)
}

// ---------- Login e sessão ----------
export const entrar = (email, senha) => pedir('POST', '/login', { corpo: { email, senha }, voltarAoLoginSem401: false })
export const confirmarCodigo = (email, codigo) => pedir('POST', '/login/codigo', { corpo: { email, codigo }, voltarAoLoginSem401: false })
export const buscarSessao = () => pedir('GET', '/sessao', { voltarAoLoginSem401: false })
export const sair = () => pedir('POST', '/logout', { voltarAoLoginSem401: false })

// ---------- Veículos ----------
export const listarVeiculos = (pagina, tamanho) => pedir('GET', `/veiculos?pagina=${pagina}&tamanho=${tamanho}`)
export const buscarVeiculo = (id) => pedir('GET', `/veiculos/${id}`)
export const criarVeiculo = (entrada) => pedir('POST', '/veiculos', { corpo: entrada })
export const salvarVeiculo = (id, entrada) => pedir('PUT', `/veiculos/${id}`, { corpo: entrada })
export const excluirVeiculo = (id) => pedir('DELETE', `/veiculos/${id}`)
export const salvarPromocao = (id, promocao) => pedir('PUT', `/veiculos/${id}/promocao`, { corpo: promocao })
export const removerPromocao = (id) => pedir('DELETE', `/veiculos/${id}/promocao`)

// ---------- Cores: cada uma com nome, hex, estoque e fotos próprias (nenhuma cor sem foto) ----------
export const adicionarCor = (id, cor) => pedir('POST', `/veiculos/${id}/cores`, { corpo: cor })
export const alterarCor = (id, corId, mudancas) => pedir('PATCH', `/veiculos/${id}/cores/${corId}`, { corpo: mudancas })
export const removerCor = (id, corId) => pedir('DELETE', `/veiculos/${id}/cores/${corId}`)

// ---------- Fotos da cor (Cloudinary: assinatura → upload direto → registro) ----------
export const pedirAssinaturaDeFoto = (categoria) => pedir('POST', '/veiculos/fotos/assinatura', { corpo: { categoria } })
export const registrarFotoDaCor = (id, corId, publicId) => pedir('POST', `/veiculos/${id}/cores/${corId}/fotos`, { corpo: { publicId } })
export const ordenarFotosDaCor = (id, corId, publicIds) => pedir('PUT', `/veiculos/${id}/cores/${corId}/fotos`, { corpo: { publicIds } })
export const removerFotoDaCor = (id, corId, publicId) => pedir('DELETE', `/veiculos/${id}/cores/${corId}/fotos?publicId=${encodeURIComponent(publicId)}`)
