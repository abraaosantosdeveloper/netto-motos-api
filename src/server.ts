// A Vercel escolhe como entrada o arquivo que importa 'fastify' (src/app, src/index ou src/server, nessa ordem).
// Por isso a montagem fica em aplicacao.ts (sem listen, usada nos testes) e este arquivo cita o tipo do Fastify
import type { FastifyInstance } from 'fastify'
import { construirApp } from './aplicacao.js'
import { env } from './config.js'

const app: FastifyInstance = await construirApp()

try {
    await app.listen({ port: env.PORTA })
} catch (erro) {
    app.log.error(erro)
    process.exit(1)
}
