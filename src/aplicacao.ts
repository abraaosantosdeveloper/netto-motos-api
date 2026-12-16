import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import type { FastifyError, FastifyReply, FastifyRequest, FastifyServerOptions } from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import { env } from './config.js'
import { ehErroDeNegocio } from './erros.js'
import { rotasAdmin } from './modules/admin/admin-rotas.js'
import { veiculoAdminRotas } from './modules/veiculos/veiculo-admin-rotas.js'
import { rotasPublicasDeVeiculos } from './modules/veiculos/veiculo-publico-rotas.js'
import { rotasDoSitemap } from './modules/seo/sitemap-rotas.js'

const REQUISICOES_POR_MINUTO_POR_IP = 120
// new URL(..., import.meta.url) é o formato que o rastreador de arquivos da Vercel reconhece: assim a pasta admin/ vai junto no deploy
const PASTA_DO_PAINEL = fileURLToPath(new URL('../admin', import.meta.url))

const MENSAGENS_DE_ERRO: Record<number, string> = {
    400: 'Requisição inválida',
    404: 'Não encontrado',
    429: 'Muitas requisições. Tente de novo em instantes',
}
// O painel mostra fotos do Cloudinary, envia o upload direto para ele e usa o Google Fonts; o resto segue o padrão do helmet
const POLITICA_DE_CONTEUDO = {
    useDefaults: true,
    directives: {
        'img-src': ["'self'", 'data:', 'https://res.cloudinary.com'],
        'connect-src': ["'self'", 'https://api.cloudinary.com'],
        'style-src': ["'self'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
    },
}

const MENSAGEM_DE_ERRO_INTERNO = 'Erro interno. Tente de novo mais tarde'

// O log fica só com método e endereço: IP, cookies e cabeçalhos não são registrados (GUIA §6)
const OPCOES_DE_LOG: FastifyServerOptions['logger'] = {
    serializers: {
        req: (request) => ({ method: request.method, url: request.url }),
    },
}

// Erros do Fastify, dos plugins e do Ajv vêm em inglês e com detalhes internos: só o erro de negócio mostra a própria mensagem
// Navegador de outra origem é barrado antes de qualquer rota. Sem cabeçalho Origin (navegação direta, curl) a requisição segue,
// porque só o navegador envia Origin, e o painel continua protegido pela sessão
async function recusarOrigemDesconhecida(request: FastifyRequest, reply: FastifyReply) {
    const origem = request.headers.origin

    if (origem === undefined || env.ORIGENS_PERMITIDAS.includes(origem)) return

    return reply.code(403).send({ mensagem: 'Origem não permitida' })
}

function mensagemDoErro(erro: FastifyError, status: number) {
    if (status >= 500) return MENSAGEM_DE_ERRO_INTERNO
    if (ehErroDeNegocio(erro)) return erro.message

    return MENSAGENS_DE_ERRO[status] ?? MENSAGENS_DE_ERRO[400]
}

function responderErro(erro: FastifyError, request: FastifyRequest, reply: FastifyReply) {
    const status = erro.statusCode ?? 500

    if (status >= 500) request.log.error(erro)

    return reply.code(status).send({ mensagem: mensagemDoErro(erro, status) })
}

export async function construirApp() {
    const app = Fastify({
        logger: env.NODE_ENV === 'test' ? false : OPCOES_DE_LOG,
        // Em produção a API fica atrás do proxy da Vercel, que envia o IP real no X-Forwarded-For
        trustProxy: env.NODE_ENV === 'production',
        // Campo não declarado no schema é recusado, não removido em silêncio (GUIA §4.1)
        ajv: { customOptions: { removeAdditional: false } },
    })

    // Antes do CORS, para que nem o preflight de outra origem seja respondido
    app.addHook('onRequest', recusarOrigemDesconhecida)
    await app.register(cookie)
    await app.register(helmet, { contentSecurityPolicy: POLITICA_DE_CONTEUDO })
    await app.register(cors, { origin: env.ORIGENS_PERMITIDAS })
    await app.register(rateLimit, { max: REQUISICOES_POR_MINUTO_POR_IP, timeWindow: '1 minute' })

    app.setErrorHandler(responderErro)
    app.setNotFoundHandler({ preHandler: app.rateLimit() }, (_request, reply) => {
        return reply.code(404).send({ mensagem: MENSAGENS_DE_ERRO[404] })
    })

    await app.register(rotasPublicasDeVeiculos, { prefix: '/api' })
    await app.register(rotasDoSitemap)
    await app.register(rotasAdmin, { prefix: '/api/admin' })
    await app.register(veiculoAdminRotas, { prefix: '/api/admin/veiculos' })
    // O subdomínio administracao.nettomotos.com.br aponta para o projeto inteiro: quem abre a raiz cai no painel
    app.get('/', (_request, reply) => reply.redirect('/admin/'))
    await app.register(fastifyStatic, {
        root: PASTA_DO_PAINEL,
        prefix: '/admin',
        redirect: true,
        setHeaders: (reply) => reply.header('X-Robots-Tag', 'noindex'),
    })

    return app
}
