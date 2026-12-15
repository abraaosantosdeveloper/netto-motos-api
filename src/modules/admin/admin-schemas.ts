const email = { type: 'string', format: 'email', maxLength: 254 } as const
const erro = {
    type: 'object',
    properties: { mensagem: { type: 'string' } },
} as const
const dadosAdmin = {
    type: 'object',
    properties: {
        nome: { type: 'string' },
        email: { type: 'string' },
    },
} as const

export const esquemaLogin = {
    body: {
        type: 'object',
        required: ['email', 'senha'],
        additionalProperties: false,
        properties: {
            email,
            // bcrypt só usa os primeiros 72 bytes da senha
            senha: { type: 'string', minLength: 1, maxLength: 72 },
        },
    },
    response: {
        202: {
            type: 'object',
            properties: { etapa: { type: 'string', enum: ['codigo'] } },
        },
        401: erro,
        429: erro,
    },
} as const

export const esquemaCodigo = {
    body: {
        type: 'object',
        required: ['email', 'codigo'],
        additionalProperties: false,
        properties: {
            email,
            codigo: { type: 'string', pattern: '^[0-9]{6}$' },
        },
    },
    response: {
        200: dadosAdmin,
        401: erro,
        429: erro,
    },
} as const

export const esquemaSessao = {
    response: {
        200: dadosAdmin,
        401: erro,
    },
} as const

export const esquemaLogout = {
    response: {
        204: { type: 'null' },
    },
} as const
