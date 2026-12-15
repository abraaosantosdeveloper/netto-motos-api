import { describe, expect, it } from 'vitest'
import { promocaoVigente } from '../../src/modules/veiculos/promocao.js'
import { precoAtualCentavos } from '../../src/modules/veiculos/veiculo-publico-servico.js'
import type { Veiculo } from '../../src/modules/veiculos/veiculo.js'

const AGORA = new Date('2026-12-14T12:00:00.000Z')
const AMANHA = new Date('2026-12-15T12:00:00.000Z')
const ONTEM = new Date('2026-12-13T12:00:00.000Z')

const veiculo = (promocao: Pick<Veiculo, 'precoPromocionalCentavos' | 'promocaoAte'>) =>
    ({ precoCentavos: 1000000, ...promocao }) as Veiculo

describe('promoção vigente', () => {
    it('vale enquanto a data de fim está no futuro', () => {
        expect(promocaoVigente({ precoPromocionalCentavos: 900000, promocaoAte: AMANHA }, AGORA)).toBe(true)
    })

    it('não vale depois do fim, nem no instante exato do fim', () => {
        expect(promocaoVigente({ precoPromocionalCentavos: 900000, promocaoAte: ONTEM }, AGORA)).toBe(false)
        expect(promocaoVigente({ precoPromocionalCentavos: 900000, promocaoAte: AGORA }, AGORA)).toBe(false)
    })

    it('sem promoção cadastrada, não vale', () => {
        expect(promocaoVigente({ precoPromocionalCentavos: null, promocaoAte: null }, AGORA)).toBe(false)
    })
})

describe('preço atual', () => {
    it('usa o preço promocional durante a promoção', () => {
        expect(precoAtualCentavos(veiculo({ precoPromocionalCentavos: 900000, promocaoAte: AMANHA }), AGORA)).toBe(900000)
    })

    it('volta ao preço normal quando a promoção vence', () => {
        expect(precoAtualCentavos(veiculo({ precoPromocionalCentavos: 900000, promocaoAte: ONTEM }), AGORA)).toBe(1000000)
    })
})
