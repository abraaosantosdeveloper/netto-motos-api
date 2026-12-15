import { env } from '../../config.js'
import { enviarEmail } from '../../email/email.js'
import type { Admin, DadosAdmin } from './admin-model.js'
import {
    buscarAdminPorEmail,
    buscarAdminPorId,
    confirmarLogin,
    limparCodigo,
    registrarFalha,
    salvarCodigo,
} from './admin-repositorio.js'
import {
    MINUTOS_CODIGO,
    calcularFalha,
    codigoValido,
    codigoVencido,
    estaBloqueado,
    somarMinutos,
} from './admin-regras.js'
import { conferirSenha } from './senha.js'
import {
    apagarSessao,
    apagarSessoesVencidas,
    buscarSessaoValida,
    criarSessao,
    tocarSessao,
} from './sessao-repositorio.js'
import { gerarCodigo, gerarToken, hashSha256 } from './token.js'

export type Credenciais = {
    email: string
    senha: string
}

export type ConfirmacaoCodigo = {
    email: string
    codigo: string
}

type Bloqueado = { tipo: 'bloqueado', ate: Date }
type CredenciaisInvalidas = { tipo: 'credenciais_invalidas' }
type CodigoInvalido = { tipo: 'codigo_invalido' }
type Recusa = CredenciaisInvalidas | CodigoInvalido

export type ResultadoLogin = Bloqueado | CredenciaisInvalidas | { tipo: 'codigo_enviado' }

export type ResultadoCodigo = Bloqueado | CodigoInvalido | {
    tipo: 'sessao_criada'
    token: string
    expiraEm: Date
    admin: DadosAdmin
}

const CREDENCIAIS_INVALIDAS: CredenciaisInvalidas = { tipo: 'credenciais_invalidas' }
const CODIGO_INVALIDO: CodigoInvalido = { tipo: 'codigo_invalido' }

// Hash bcrypt (custo 12) de um texto aleatório descartado. Conferir a senha contra ele quando o
// e-mail não existe faz a resposta levar o mesmo tempo e não revela quais e-mails estão cadastrados.
const HASH_FALSO = '$2b$12$fp2YiFVoB4eNHHPIxpHMbOpTiNgMf95.Np/l9PXa5XrBCIgT15veq'

function normalizarEmail(email: string) {
    return email.trim().toLowerCase()
}

// Senha ou código errado conta como falha; a 5ª seguida bloqueia a conta
async function recusarTentativa<R extends Recusa>(admin: Admin, agora: Date, recusa: R): Promise<Bloqueado | R> {
    const falha = calcularFalha(admin.tentativasFalhas, agora)
    await registrarFalha(admin.id, falha)

    return falha.bloqueadoAte ? { tipo: 'bloqueado', ate: falha.bloqueadoAte } : recusa
}

async function enviarCodigo(admin: Admin, agora: Date) {
    const codigo = gerarCodigo()
    await salvarCodigo(admin.id, hashSha256(codigo), somarMinutos(agora, MINUTOS_CODIGO))

    await enviarEmail({
        para: admin.email,
        assunto: 'Seu código de acesso ao painel Netto Motos',
        texto: `Seu código é ${codigo}. Ele vale ${MINUTOS_CODIGO} minutos.\n\nSe não foi você quem tentou entrar, troque a senha do painel.`,
    })
}

async function abrirSessao(admin: Admin, agora: Date): Promise<ResultadoCodigo> {
    const token = gerarToken()
    const expiraEm = somarMinutos(agora, env.SESSAO_DURACAO_HORAS * 60)

    await apagarSessoesVencidas(agora)
    await criarSessao({ tokenHash: hashSha256(token), adminId: admin.id, expiraEm })

    return { tipo: 'sessao_criada', token, expiraEm, admin: { nome: admin.nome, email: admin.email } }
}

// Etapa 1: confere e-mail e senha e manda o código de 6 dígitos por e-mail
export async function iniciarLogin(credenciais: Credenciais, agora: Date): Promise<ResultadoLogin> {
    const admin = await buscarAdminPorEmail(normalizarEmail(credenciais.email))

    if (!admin) {
        await conferirSenha(credenciais.senha, HASH_FALSO)
        return CREDENCIAIS_INVALIDAS
    }

    if (estaBloqueado(admin, agora)) return { tipo: 'bloqueado', ate: admin.bloqueadoAte }

    const senhaCorreta = await conferirSenha(credenciais.senha, admin.senhaHash)
    if (!senhaCorreta) return recusarTentativa(admin, agora, CREDENCIAIS_INVALIDAS)

    await enviarCodigo(admin, agora)
    return { tipo: 'codigo_enviado' }
}

// Etapa 2: confere o código (MFA) e cria a sessão
export async function confirmarCodigo(confirmacao: ConfirmacaoCodigo, agora: Date): Promise<ResultadoCodigo> {
    const admin = await buscarAdminPorEmail(normalizarEmail(confirmacao.email))

    if (!admin) return CODIGO_INVALIDO
    if (estaBloqueado(admin, agora)) return { tipo: 'bloqueado', ate: admin.bloqueadoAte }
    if (codigoVencido(admin, agora)) await limparCodigo(admin.id)

    const codigoCorreto = codigoValido(admin, hashSha256(confirmacao.codigo), agora)
    if (!codigoCorreto) return recusarTentativa(admin, agora, CODIGO_INVALIDO)

    await confirmarLogin(admin.id, agora)
    return abrirSessao(admin, agora)
}

// Devolve o id do admin dono da sessão, ou undefined se ela não vale mais
export async function validarSessao(token: string, agora: Date) {
    const tokenHash = hashSha256(token)
    const vistoDesde = somarMinutos(agora, -env.SESSAO_INATIVIDADE_MIN)
    const sessao = await buscarSessaoValida({ tokenHash, agora, vistoDesde })

    if (sessao) await tocarSessao(tokenHash, agora)
    return sessao?.adminId
}

export async function encerrarSessao(token: string) {
    await apagarSessao(hashSha256(token))
}

export async function buscarDadosAdmin(adminId: number): Promise<DadosAdmin | undefined> {
    const admin = await buscarAdminPorId(adminId)
    return admin && { nome: admin.nome, email: admin.email }
}
