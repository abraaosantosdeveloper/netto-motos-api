const formatoDeReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const formatoDeNumero = new Intl.NumberFormat('pt-BR')

export type DadosDaMensagem = {
    nomeDoVeiculo: string
    cor: string
    ano: number
    km: number
    precoCentavos: number
}

export function montarMensagemWhatsapp(dados: DadosDaMensagem) {
    const preco = formatoDeReais.format(dados.precoCentavos / 100)
    const km = formatoDeNumero.format(dados.km)

    return `Olá! Tenho interesse no ${dados.nomeDoVeiculo}, cor ${dados.cor}, ano ${dados.ano}, ${km} km, por ${preco}. Ainda está disponível?`
}

// Formato do link de conversa do WhatsApp: https://wa.me/<número só com dígitos>?text=<mensagem codificada>
export function montarLinkWhatsapp(numero: string, mensagem: string) {
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`
}
