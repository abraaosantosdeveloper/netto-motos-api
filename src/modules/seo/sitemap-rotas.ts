import type { FastifyInstance } from 'fastify'
import { listarParaSitemap } from '../veiculos/veiculo-repositorio.js'
import type { EntradaDoSitemap } from '../veiculos/veiculo-repositorio.js'

// Sitemap das páginas de veículo do site (Google Search Central, "Criar e enviar um sitemap").
// Fica neste host porque o site é estático (GitHub Pages) e o estoque muda a cada cadastro; o robots.txt
// de nettomotos.com.br aponta para cá (envio entre sites pelo robots.txt, aceito pelo Google).
const ENDERECO_DO_SITE = 'https://nettomotos.com.br'
// Uma hora de cache: o Google não lê o sitemap a cada minuto e o banco não é consultado à toa
const CACHE_DO_SITEMAP = 'public, max-age=3600'

const ESCAPES_DO_XML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&apos;' }

const escaparXml = (texto: string) => texto.replace(/[&<>"']/g, (caractere) => ESCAPES_DO_XML[caractere] ?? caractere)

// lastmod no formato W3C com fuso (toISOString termina em Z), como pede o Google
const paraUrl = ({ slug, atualizadoEm }: EntradaDoSitemap) => [
    '  <url>',
    `    <loc>${escaparXml(`${ENDERECO_DO_SITE}/veiculo.html?slug=${encodeURIComponent(slug)}`)}</loc>`,
    `    <lastmod>${new Date(atualizadoEm).toISOString()}</lastmod>`,
    '  </url>',
].join('\n')

export function montarSitemap(entradas: EntradaDoSitemap[]) {
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entradas.map(paraUrl),
        '</urlset>',
        '',
    ].join('\n')
}

export async function rotasDoSitemap(app: FastifyInstance) {
    app.get('/sitemap-veiculos.xml', async (_request, reply) => {
        const entradas = await listarParaSitemap()

        return reply.type('application/xml; charset=utf-8').header('Cache-Control', CACHE_DO_SITEMAP).send(montarSitemap(entradas))
    })
}
