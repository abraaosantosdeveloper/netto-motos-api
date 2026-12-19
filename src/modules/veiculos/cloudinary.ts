import { randomUUID } from 'node:crypto'
import { v2 as cloudinary } from 'cloudinary'
import { env } from '../../config.js'
import type { Categoria } from './categorias.js'

// Wrapper do SDK oficial (cloudinary v2): o resto do código não fala com o Cloudinary direto
cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
})

export const FORMATOS_PERMITIDOS = ['jpg', 'png', 'webp']
export const TAMANHO_MAXIMO_BYTES = 8 * 1024 * 1024
// Pastas já criadas no Cloudinary do Abraão: uma por categoria, dentro de netto-motos
const PASTA_POR_CATEGORIA: Record<Categoria, string> = {
    moto: 'netto-motos/motos',
    moto_usada: 'netto-motos/motos_usadas',
    bike_eletrica: 'netto-motos/bikes_eletricas',
    carro: 'netto-motos/carros',
}
const NAO_ENCONTRADO = 404

export type AssinaturaUpload = {
    cloudName: string
    apiKey: string
    timestamp: number
    publicId: string
    pasta: string
    formatosPermitidos: string
    assinatura: string
}

export type ImagemEnviada = {
    publicId: string
    url: string
    formato: string
    bytes: number
}

type ErroDoCloudinary = { error?: { http_code?: number } }

// Ex.: netto-motos/motos/<uuid>. A foto é presa ao veículo e à cor só quando o anúncio é salvo
export function prefixoDasFotos(categoria: Categoria) {
    return `${PASTA_POR_CATEGORIA[categoria]}/`
}

// Upload assinado: o servidor decide o public_id, a pasta e os formatos; o navegador só envia o arquivo.
// public_id com a pasta no começo organiza contas em fixed folder mode; asset_folder, contas em dynamic folder mode
export function assinarUpload(categoria: Categoria): AssinaturaUpload {
    const timestamp = Math.round(Date.now() / 1000)
    const publicId = `${prefixoDasFotos(categoria)}${randomUUID()}`
    const pasta = PASTA_POR_CATEGORIA[categoria]
    const formatosPermitidos = FORMATOS_PERMITIDOS.join(',')
    const parametros = { timestamp, public_id: publicId, asset_folder: pasta, allowed_formats: formatosPermitidos }

    return {
        cloudName: env.CLOUDINARY_CLOUD_NAME,
        apiKey: env.CLOUDINARY_API_KEY,
        timestamp,
        publicId,
        pasta,
        formatosPermitidos,
        assinatura: cloudinary.utils.api_sign_request(parametros, env.CLOUDINARY_API_SECRET),
    }
}

// Consulta a imagem na Admin API: é o próprio Cloudinary que diz o formato e o tamanho reais
export async function buscarImagem(publicId: string): Promise<ImagemEnviada | undefined> {
    try {
        const imagem = await cloudinary.api.resource(publicId)
        return { publicId: imagem.public_id, url: imagem.secure_url, formato: imagem.format, bytes: imagem.bytes }
    } catch (erro) {
        if ((erro as ErroDoCloudinary).error?.http_code === NAO_ENCONTRADO) return undefined
        throw erro
    }
}

export async function removerImagens(publicIds: string[]) {
    if (publicIds.length === 0) return
    await cloudinary.api.delete_resources(publicIds)
}
