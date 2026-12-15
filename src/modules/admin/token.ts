import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

export function gerarToken() {
    return randomBytes(32).toString('base64url')
}

export function gerarCodigo() {
    return randomInt(0, 1_000_000).toString().padStart(6, '0')
}

export function hashSha256(valor: string) {
    return createHash('sha256').update(valor).digest('hex')
}

// Compara em tempo constante para não vazar, pelo tempo de resposta, quantos caracteres batem
export function mesmoHash(hashA: string, hashB: string) {
    return hashA.length === hashB.length && timingSafeEqual(Buffer.from(hashA), Buffer.from(hashB))
}
