import { env } from '../../config.js'

// Unidades da loja. O visitante escolhe com qual falar, por isso cada cor leva um link de WhatsApp por unidade.
// O id é o mesmo de UNIDADES em js/config.js do site, que mostra o nome e o telefone.
export const UNIDADES = [
    { id: 'cabo', whatsapp: env.WHATSAPP_CABO },
    { id: 'ponte-dos-carvalhos', whatsapp: env.WHATSAPP_PONTE_DOS_CARVALHOS },
] as const
