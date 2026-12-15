import { describe, expect, it } from 'vitest'
import { gerarCodigo, gerarToken, hashSha256, mesmoHash } from '../../src/modules/admin/token.js'

describe('tokens e códigos', () => {
    it('o código tem sempre 6 dígitos', () => {
        const codigos = Array.from({ length: 200 }, gerarCodigo)

        expect(codigos.every((codigo) => /^\d{6}$/.test(codigo))).toBe(true)
    })

    it('o token da sessão tem 256 bits e não se repete', () => {
        const token = gerarToken()

        expect(Buffer.from(token, 'base64url')).toHaveLength(32)
        expect(gerarToken()).not.toBe(token)
    })

    it('o hash é SHA-256 em hexadecimal e não guarda o valor original', () => {
        const hash = hashSha256('segredo')

        expect(hash).toMatch(/^[0-9a-f]{64}$/)
        expect(hash).not.toContain('segredo')
    })

    it('compara hashes, inclusive de tamanhos diferentes, sem lançar erro', () => {
        expect(mesmoHash(hashSha256('a'), hashSha256('a'))).toBe(true)
        expect(mesmoHash(hashSha256('a'), hashSha256('b'))).toBe(false)
        expect(mesmoHash(hashSha256('a'), 'curto')).toBe(false)
    })
})
