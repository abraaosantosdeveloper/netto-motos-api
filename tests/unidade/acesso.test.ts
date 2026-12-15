import { describe, expect, it } from 'vitest'
import { diaDoAcesso, gerarHashDoVisitante } from '../../src/modules/acessos/acesso-servico.js'

const VISITANTE = { ip: '203.0.113.10', userAgent: 'Mozilla/5.0' }

describe('contador de acessos (Mais procurados)', () => {
    it('o dia do acesso é a data no formato AAAA-MM-DD', () => {
        expect(diaDoAcesso(new Date('2026-12-14T12:00:00.000Z'))).toBe('2026-12-14')
    })

    it('o mesmo visitante gera o mesmo hash no mesmo dia', () => {
        expect(gerarHashDoVisitante(VISITANTE, '2026-12-14')).toBe(gerarHashDoVisitante(VISITANTE, '2026-12-14'))
    })

    it('o sal diário muda o hash no dia seguinte', () => {
        expect(gerarHashDoVisitante(VISITANTE, '2026-12-14')).not.toBe(gerarHashDoVisitante(VISITANTE, '2026-12-15'))
    })

    it('o IP nunca aparece no hash', () => {
        const hash = gerarHashDoVisitante(VISITANTE, '2026-12-14')

        expect(hash).toMatch(/^[0-9a-f]{64}$/)
        expect(hash).not.toContain(VISITANTE.ip)
    })
})
