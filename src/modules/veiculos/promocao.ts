import type { Veiculo } from './veiculo.js'

type Promocao = Pick<Veiculo, 'precoPromocionalCentavos' | 'promocaoAte'>

// O banco garante que preço promocional e data vêm juntos: basta olhar a data
export function promocaoVigente(veiculo: Promocao, agora: Date) {
    return veiculo.promocaoAte !== null && veiculo.promocaoAte > agora
}
