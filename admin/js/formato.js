// Dinheiro e datas no padrão brasileiro. A API trabalha em centavos inteiros e datas ISO 8601.

const FUSO_DA_LOJA = 'America/Recife'
const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const diaMes = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO_DA_LOJA })

/** 1899000 → "R$ 18.990,00" */
export const formatarPreco = (centavos) => real.format(centavos / 100)

/** "2026-12-20T02:59:59.000Z" → "19/12" */
export const formatarDiaMes = (iso) => diaMes.format(new Date(iso))

/** "18.990,50", "18990" ou "R$ 18.990" → 1899050 centavos. NaN quando não é um valor. */
export function lerCentavos(texto) {
  const limpo = String(texto).replace(/[^\d,]/g, '').replace(',', '.')
  const valor = Number(limpo)
  return limpo !== '' && Number.isFinite(valor) ? Math.round(valor * 100) : NaN
}

/** 1899050 → "18.990,50" (para preencher um campo de valor) */
export const centavosParaCampo = (centavos) => (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/**
 * Data escolhida no <input type="date"> ("2026-12-20") → fim desse dia no fuso da loja, em ISO 8601.
 * Recife é UTC−3 o ano todo (sem horário de verão desde 2019).
 */
export const fimDoDiaEmIso = (dia) => new Date(`${dia}T23:59:59.999-03:00`).toISOString()
