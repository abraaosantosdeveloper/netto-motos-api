import Fastify from 'fastify'
import { z } from 'zod'

const envSchema = z.object({
    PORT: z.coerce.number().default(3000),
    DATABASE_URL: z.url(),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

})

export const env = envSchema.parse(process.env)

const fastify = Fastify({
    logger: true
})

fastify.get('/', function (req, res){
    res.send({ message: 'Servidor rodando!'})
})

fastify.listen({port: 3000})