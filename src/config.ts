import { z } from 'zod'

const numeroDeWhatsapp = z.string().regex(/^55\d{10,11}$/, 'Use só dígitos, com 55 e DDD')

const envSchema = z.object({
    PORTA: z.coerce.number().default(3000),
    DB_URL: z.url(),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    ORIGENS_PERMITIDAS: z.string()
        .default('https://nettomotos.com.br,https://www.nettomotos.com.br,https://administracao.nettomotos.com.br')
        .transform((lista) => lista.split(',').map((origem) => origem.trim())),
    // WhatsApp de cada unidade da loja: só dígitos, com 55 e DDD
    WHATSAPP_CABO: numeroDeWhatsapp,
    WHATSAPP_PONTE_DOS_CARVALHOS: numeroDeWhatsapp,
    SEGREDO_ACESSOS: z.string().min(32),
    CLOUDINARY_CLOUD_NAME: z.string().min(1),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),

    // E-mail (Gmail com senha de app: TLS direto na porta 465)
    SMTP_HOST: z.string().default('smtp.gmail.com'),
    SMTP_PORTA: z.coerce.number().int().positive().default(465),
    APP_EMAIL: z.email(),
    APP_PASSWORD: z.string().min(1),

    // Sessão do admin
    SESSAO_INATIVIDADE_MIN: z.coerce.number().int().positive('Use minutos inteiros maiores que zero').default(30),
    SESSAO_DURACAO_HORAS: z.coerce.number().int().positive('Use horas inteiras maiores que zero: a sessão precisa de duração máxima (GUIA §6)').default(8),
})

export const env = envSchema.parse(process.env)

// Só o seed do admin usa estas variáveis, por isso ficam fora do env da API
const adminInicialSchema = z.object({
    ADMIN_NOME: z.string().trim().min(1).max(100),
    ADMIN_EMAIL: z.email(),
    ADMIN_SENHA: z.string().min(12).max(72),
})

export function lerAdminInicial() {
    return adminInicialSchema.parse(process.env)
}
