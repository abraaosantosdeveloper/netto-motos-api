// Envio de foto pelo upload assinado do Cloudinary (doc: "Upload images and videos › Signed uploads").
// 1. a API assina os parâmetros (pasta da categoria); 2. o navegador manda o arquivo direto ao Cloudinary.
// A foto só passa a valer quando a API a grava numa cor. O arquivo nunca passa pelo nosso servidor,
// e o segredo do Cloudinary nunca chega ao navegador.
import { ErroDaApi, pedirAssinaturaDeFoto } from './api.js'

const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp']
const TAMANHO_MAXIMO_BYTES = 8 * 1024 * 1024

/** Mensagem do problema do arquivo, ou null quando ele pode subir. */
export function problemaDoArquivo(arquivo) {
  if (!TIPOS_ACEITOS.includes(arquivo.type)) return `${arquivo.name}: use JPG, PNG ou WebP.`
  return arquivo.size > TAMANHO_MAXIMO_BYTES ? `${arquivo.name}: a foto passa de 8 MB.` : null
}

/** Sobe uma foto ao Cloudinary e devolve { publicId, url } para a cor usar. */
export async function subirFoto(categoria, arquivo) {
  const assinatura = await pedirAssinaturaDeFoto(categoria)

  // os parâmetros assinados vão exatamente como a API devolveu, senão o Cloudinary recusa a assinatura
  const formulario = new FormData()
  formulario.append('file', arquivo)
  formulario.append('api_key', assinatura.apiKey)
  formulario.append('timestamp', String(assinatura.timestamp))
  formulario.append('public_id', assinatura.publicId)
  formulario.append('asset_folder', assinatura.pasta)
  formulario.append('allowed_formats', assinatura.formatosPermitidos)
  formulario.append('signature', assinatura.assinatura)

  let resposta
  try {
    resposta = await fetch(`https://api.cloudinary.com/v1_1/${assinatura.cloudName}/image/upload`, { method: 'POST', body: formulario })
  } catch {
    throw new ErroDaApi(0, `${arquivo.name}: não foi possível enviar a foto. Verifique a internet.`)
  }
  if (!resposta.ok) throw new ErroDaApi(resposta.status, `${arquivo.name}: o Cloudinary recusou a foto.`)

  const enviada = await resposta.json()
  return { publicId: assinatura.publicId, url: enviada.secure_url }
}
