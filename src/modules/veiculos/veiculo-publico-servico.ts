import { listarMaisProcurados } from '../acessos/acesso-repositorio.js'
import { MARCAS } from './categorias.js'
import type { Marca } from './categorias.js'
import { promocaoVigente } from './promocao.js'
import type { Categoria } from './categorias.js'
import type { Veiculo } from './veiculo.js'
import {
    TAMANHO_DA_PAGINA,
    buscarDisponivelPorSlug,
    listarNovidades,
    listarOfertasVigentes,
    listarCoresDisponiveis,
    listarVitrine,
} from './veiculo-repositorio.js'
import { UNIDADES } from './unidades.js'
import { montarLinkWhatsapp, montarMensagemWhatsapp } from './veiculo-whatsapp.js'

export type FiltrosDaVitrine = {
    categoria?: Categoria
    marca?: Marca
    cor?: string
    busca?: string
    precoMinimo?: number
    precoMaximo?: number
    pagina: number
}

const SEM_PROMOCAO = { precoPromocionalCentavos: null, promocaoAte: null }

function promocaoPublica(veiculo: Veiculo, agora: Date) {
    if (!promocaoVigente(veiculo, agora)) return SEM_PROMOCAO

    return { precoPromocionalCentavos: veiculo.precoPromocionalCentavos, promocaoAte: veiculo.promocaoAte }
}

export function precoAtualCentavos(veiculo: Veiculo, agora: Date) {
    return promocaoPublica(veiculo, agora).precoPromocionalCentavos ?? veiculo.precoCentavos
}

function nomeDoVeiculo(veiculo: Veiculo) {
    const marca = MARCAS[veiculo.marca as Marca]?.nome ?? veiculo.marca

    return [marca, veiculo.modelo, veiculo.versao].filter(Boolean).join(' ')
}

function mesmoNome(nome: string, outroNome: string) {
    return nome.toLocaleLowerCase('pt-BR') === outroNome.toLocaleLowerCase('pt-BR')
}

// A capa é a primeira foto da cor filtrada; sem filtro, da primeira cor que ainda tem estoque
function capaDoVeiculo(veiculo: Veiculo, corFiltrada?: string) {
    const coresComEstoque = veiculo.cores.filter((cor) => cor.quantidade > 0)
    const corDaCapa = coresComEstoque.find((cor) => corFiltrada !== undefined && mesmoNome(cor.nome, corFiltrada)) ?? coresComEstoque[0]

    return corDaCapa?.fotos[0]?.url ?? null
}

function paraResumo(veiculo: Veiculo, agora: Date, corFiltrada?: string) {
    return {
        slug: veiculo.slug,
        categoria: veiculo.categoria,
        marca: veiculo.marca,
        modelo: veiculo.modelo,
        versao: veiculo.versao,
        ano: veiculo.ano,
        km: veiculo.km,
        condicao: veiculo.condicao,
        precoCentavos: veiculo.precoCentavos,
        ...promocaoPublica(veiculo, agora),
        capa: capaDoVeiculo(veiculo, corFiltrada),
    }
}

// A quantidade de cada cor nunca sai na API pública: só se a cor ainda tem estoque
function paraCoresPublicas(veiculo: Veiculo, agora: Date) {
    const dadosDaMensagem = {
        nomeDoVeiculo: nomeDoVeiculo(veiculo),
        ano: veiculo.ano,
        km: veiculo.km,
        precoCentavos: precoAtualCentavos(veiculo, agora),
    }

    return veiculo.cores.map((cor) => {
        const mensagem = montarMensagemWhatsapp({ ...dadosDaMensagem, cor: cor.nome })

        return {
            id: cor.id,
            nome: cor.nome,
            hex: cor.hex,
            disponivel: cor.quantidade > 0,
            fotos: cor.fotos.map((foto) => ({ url: foto.url })),
            whatsapp: UNIDADES.map((unidade) => ({ unidade: unidade.id, link: montarLinkWhatsapp(unidade.whatsapp, mensagem) })),
        }
    })
}

function paraDetalhe(veiculo: Veiculo, agora: Date) {
    return {
        ...paraResumo(veiculo, agora),
        descricao: veiculo.descricao,
        fichaTecnica: veiculo.fichaTecnica,
        cores: paraCoresPublicas(veiculo, agora),
    }
}

export async function montarInicio(agora: Date) {
    const [ofertas, maisProcurados, novidades] = await Promise.all([
        listarOfertasVigentes(),
        listarMaisProcurados(),
        listarNovidades(),
    ])
    const paraCard = (veiculo: Veiculo) => paraResumo(veiculo, agora)

    return {
        ofertas: ofertas.map(paraCard),
        maisProcurados: maisProcurados.map(paraCard),
        novidades: novidades.map(paraCard),
    }
}

export async function listarVitrinePublica(filtros: FiltrosDaVitrine, agora: Date) {
    const { itens, total } = await listarVitrine({
        categoria: filtros.categoria,
        marca: filtros.marca,
        cor: filtros.cor,
        busca: filtros.busca,
        precoMinimoCentavos: filtros.precoMinimo,
        precoMaximoCentavos: filtros.precoMaximo,
        pagina: filtros.pagina,
    })

    return {
        itens: itens.map((veiculo) => paraResumo(veiculo, agora, filtros.cor)),
        total,
        pagina: filtros.pagina,
        porPagina: TAMANHO_DA_PAGINA,
    }
}

export async function buscarDetalhePublico(slug: string, agora: Date) {
    const veiculo = await buscarDisponivelPorSlug(slug)

    return veiculo ? paraDetalhe(veiculo, agora) : null
}

export async function listarCoresDoCatalogo(categoria?: Categoria) {
    return listarCoresDisponiveis(categoria)
}
