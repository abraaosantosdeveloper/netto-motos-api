// A Vercel escolhe como entrada o arquivo que importa 'fastify' (src/app, src/index ou src/server, nessa ordem).
// Por isso a montagem fica em aplicacao.ts (sem listen, usada nos testes) e este arquivo cita o tipo do Fastify
import type { FastifyInstance } from 'fastify'
import { construirApp } from './aplicacao.js'
import { env } from './config.js'

const app: FastifyInstance = await construirApp()

// Sem await, como no exemplo da doc da Vercel (Fastify on Vercel): lá o listen é interceptado,
// e esperar a promessa dele no topo do módulo pode deixar a função parada até o tempo limite
app.listen({ port: env.PORTA }).catch((erro: unknown) => {
    app.log.error(erro)
    process.exit(1)
})
