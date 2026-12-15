// Login do administrador em duas etapas (GUIA §6): e-mail e senha → código de 6 dígitos enviado por e-mail.
// O e-mail e a senha ficam só nestas variáveis, entre as duas etapas (para reenviar o código). Nada em localStorage.
import { buscarSessao, confirmarCodigo, entrar } from './api.js'
import { porId } from './dom.js'

const etapaSenha = porId('etapa-senha')
const etapaCodigo = porId('etapa-codigo')
let credenciais = null

/** 429 vem com Retry-After em segundos: mostramos em minutos. */
const mensagemDoErro = (erro) => erro.status === 429 && erro.esperarSegundos
  ? `Muitas tentativas. Tente de novo em ${Math.ceil(erro.esperarSegundos / 60)} min.`
  : erro.message

function mostrarErro(elemento, erro) {
  elemento.textContent = erro ? mensagemDoErro(erro) : ''
  elemento.hidden = !erro
}

function trocarEtapa(etapa) {
  const codigo = etapa === 'codigo'
  etapaSenha.hidden = codigo
  etapaCodigo.hidden = !codigo
  const campo = codigo ? etapaCodigo.elements.codigo : etapaSenha.elements.email
  campo.focus()
}

/** Desabilita o botão enquanto a API responde, para não enviar duas vezes. */
async function enviando(formulario, acao) {
  const botao = formulario.querySelector('[type="submit"]')
  botao.disabled = true
  try {
    await acao()
  } finally {
    botao.disabled = false
  }
}

etapaSenha.addEventListener('submit', (evento) => {
  evento.preventDefault()
  if (!etapaSenha.reportValidity()) return
  credenciais = { email: etapaSenha.elements.email.value.trim().toLowerCase(), senha: etapaSenha.elements.senha.value }
  enviando(etapaSenha, async () => {
    try {
      await entrar(credenciais.email, credenciais.senha)
      mostrarErro(porId('erro-senha'), null)
      porId('codigo-enviado').textContent = `Enviamos um código para ${credenciais.email}.`
      trocarEtapa('codigo')
    } catch (erro) {
      mostrarErro(porId('erro-senha'), erro)
    }
  })
})

etapaCodigo.addEventListener('submit', (evento) => {
  evento.preventDefault()
  if (!etapaCodigo.reportValidity()) return
  enviando(etapaCodigo, async () => {
    try {
      await confirmarCodigo(credenciais.email, etapaCodigo.elements.codigo.value)
      credenciais = null
      location.replace('./painel.html')
    } catch (erro) {
      mostrarErro(porId('erro-codigo'), erro)
      etapaCodigo.elements.codigo.select()
    }
  })
})

porId('reenviar').addEventListener('click', async () => {
  try {
    await entrar(credenciais.email, credenciais.senha)
    porId('codigo-enviado').textContent = `Enviamos um novo código para ${credenciais.email}.`
    mostrarErro(porId('erro-codigo'), null)
  } catch (erro) {
    mostrarErro(porId('erro-codigo'), erro)
  }
})

porId('voltar').addEventListener('click', () => {
  etapaCodigo.reset()
  mostrarErro(porId('erro-codigo'), null)
  trocarEtapa('senha')
})

// quem já tem sessão vai direto para o painel
buscarSessao().then(() => location.replace('./painel.html')).catch(() => trocarEtapa('senha'))
