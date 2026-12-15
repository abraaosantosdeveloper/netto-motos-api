import { construirApp } from './app.js'
import { env } from './config.js'

const app = await construirApp()

try {
    await app.listen({ port: env.PORTA })
} catch (erro) {
    app.log.error(erro)
    process.exit(1)
}
