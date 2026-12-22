import { randomUUID } from 'node:crypto'
import { erroDeNegocio } from '../../erros.js'
import { normalizarMarca } from './categorias.js'
import type { Categoria } from './categorias.js'
import * as fotosNaNuvem from './cloudinary.js'
import * as repositorio from './veiculo-repositorio.js'
import type { Cor, Foto, Veiculo } from './veiculo.js'
import type { AlteracaoCor, EdicaoVeiculo, EntradaCor, EntradaPromocao, EntradaVeiculo, Paginacao } from './veiculo-schemas.js'

// Regras de negócio do painel. Erro de regra vira erroDeNegocio, e o error handler do app responde { mensagem }.
// Cada cor tem as suas fotos: não existe cor sem foto, nem foto sem cor

const VIOLACAO_DE_UNICIDADE = '23505'

const veiculoNaoEncontrado = () => erroDeNegocio(404, 'Veículo não encontrado')
const corNaoEncontrada = () => erroDeNegocio(404, 'Cor não encontrada neste veículo')
const regraViolada = (mensagem: string) => erroDeNegocio(422, mensagem)

function confirmarQueExiste(veiculo: Veiculo | undefined) {
    if (!veiculo) throw veiculoNaoEncontrado()
    return veiculo
}

// ---------- Slug ----------

function gerarSlugBase(veiculo: EdicaoVeiculo) {
    return [veiculo.marca, veiculo.modelo, veiculo.versao, veiculo.ano]
        .filter(Boolean)
        .join(' ')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
}

async function gerarSlugUnico(veiculo: EdicaoVeiculo) {
    const base = gerarSlugBase(veiculo)

    for (let numero = 1; ; numero++) {
        const slug = numero === 1 ? base : `${base}-${numero}`
        if (!await repositorio.slugExiste(slug)) return slug
    }
}

// ---------- Fotos ----------

// A foto foi enviada direto ao Cloudinary pelo navegador. Antes de guardar, conferimos lá
// que ela está na pasta da categoria e tem o formato e o tamanho permitidos
async function conferirFoto(categoria: Categoria, publicId: string): Promise<Foto> {
    if (!publicId.startsWith(fotosNaNuvem.prefixoDasFotos(categoria))) throw regraViolada('Foto fora da pasta desta categoria')

    const imagem = await fotosNaNuvem.buscarImagem(publicId)
    if (!imagem) throw regraViolada('A foto não foi encontrada no Cloudinary')

    const formatoValido = fotosNaNuvem.FORMATOS_PERMITIDOS.includes(imagem.formato)
    const tamanhoValido = imagem.bytes <= fotosNaNuvem.TAMANHO_MAXIMO_BYTES

    if (!formatoValido || !tamanhoValido) {
        await fotosNaNuvem.removerImagens([publicId])
        throw regraViolada('A foto precisa ser JPG, PNG ou WebP e ter até 8 MB')
    }

    return { url: imagem.url, publicId }
}

const conferirFotos = (categoria: Categoria, publicIds: string[]) =>
    Promise.all(publicIds.map((publicId) => conferirFoto(categoria, publicId)))

const publicIdsDe = (fotos: Foto[]) => fotos.map((foto) => foto.publicId)

const todasAsFotos = (veiculo: Veiculo) => veiculo.cores.flatMap((cor) => publicIdsDe(cor.fotos))

// Uma foto pertence a uma só cor de um só anúncio: senão, apagar um anúncio quebraria a imagem do outro
async function exigirFotosNovas(publicIds: string[]) {
    const emUso = await repositorio.fotosEmUso(publicIds)
    if (emUso.length > 0) throw erroDeNegocio(409, 'Essa foto já está em uso em um anúncio. Envie uma foto nova')
}

// ---------- Cores ----------

const mesmoNome = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function exigirNomeLivre(cores: Cor[], nome: string) {
    if (cores.some((cor) => mesmoNome(cor.nome, nome))) throw regraViolada('Já existe uma cor com esse nome no anúncio')
}

function encontrarCor(veiculo: Veiculo, corId: string) {
    const cor = veiculo.cores.find((existente) => existente.id === corId)
    if (!cor) throw corNaoEncontrada()
    return cor
}

const trocarCor = (cores: Cor[], nova: Cor) => cores.map((cor) => cor.id === nova.id ? nova : cor)

async function criarCor(categoria: Categoria, entrada: EntradaCor): Promise<Cor> {
    await exigirFotosNovas(entrada.fotos)
    const fotos = await conferirFotos(categoria, entrada.fotos)
    return { id: randomUUID(), nome: entrada.nome.trim(), hex: entrada.hex.toLowerCase(), quantidade: entrada.quantidade, fotos }
}

async function salvarCores(veiculo: Veiculo, cores: Cor[]) {
    return confirmarQueExiste(await repositorio.atualizarCores(veiculo.id, cores))
}

// ---------- Veículo ----------

export async function listarVeiculosDoPainel(paginacao: Paginacao) {
    const { itens, total } = await repositorio.listarTodos(paginacao)
    return { itens, total, ...paginacao }
}

export async function buscarVeiculo(id: number) {
    return confirmarQueExiste(await repositorio.buscarPorId(id))
}

// O anúncio nasce com uma cor e as fotos dela. "Derivar" um modelo é isto também: o painel
// pré-preenche o formulário com outro anúncio e cria um anúncio novo
export async function cadastrarVeiculo({ cor, ...entrada }: EntradaVeiculo) {
    const dados = { ...entrada, marca: normalizarMarca(entrada.marca) }
    const primeiraCor = await criarCor(dados.categoria, cor)
    const slug = await gerarSlugUnico(dados)

    try {
        return await repositorio.inserir({ ...dados, slug, cores: [primeiraCor], precoPromocionalCentavos: null, promocaoAte: null })
    } catch (erro) {
        const slugEmUso = (erro as { code?: string }).code === VIOLACAO_DE_UNICIDADE
        throw slugEmUso ? erroDeNegocio(409, 'Outro cadastro usou esse endereço agora há pouco. Tente de novo') : erro
    }
}

export async function editarVeiculo(id: number, edicao: EdicaoVeiculo) {
    const atual = await buscarVeiculo(id)

    if (edicao.categoria !== atual.categoria) throw regraViolada('A categoria não muda depois de publicada. Cadastre outro anúncio')

    const promocaoFicariaMaior = atual.precoPromocionalCentavos !== null && atual.precoPromocionalCentavos >= edicao.precoCentavos
    if (promocaoFicariaMaior) throw regraViolada('O preço promocional deve ser menor que o preço normal')

    return confirmarQueExiste(await repositorio.atualizar(id, { ...edicao, marca: normalizarMarca(edicao.marca) }))
}

export async function excluirVeiculo(id: number) {
    const removido = confirmarQueExiste(await repositorio.remover(id))
    await fotosNaNuvem.removerImagens(todasAsFotos(removido))
}

// ---------- Promoção ----------

export async function definirPromocao(id: number, entrada: EntradaPromocao, agora: Date) {
    const veiculo = await buscarVeiculo(id)
    const promocaoAte = new Date(entrada.promocaoAte)

    if (promocaoAte <= agora) throw regraViolada('A data de fim da promoção precisa estar no futuro')
    if (entrada.precoPromocionalCentavos >= veiculo.precoCentavos) throw regraViolada('O preço promocional deve ser menor que o preço normal')

    const promocao = { precoPromocionalCentavos: entrada.precoPromocionalCentavos, promocaoAte }
    return confirmarQueExiste(await repositorio.atualizarPromocao(id, promocao))
}

export async function removerPromocao(id: number) {
    const semPromocao = { precoPromocionalCentavos: null, promocaoAte: null }
    return confirmarQueExiste(await repositorio.atualizarPromocao(id, semPromocao))
}

// ---------- Cores de um anúncio ----------

export function assinarUploadDeFoto(categoria: Categoria) {
    return fotosNaNuvem.assinarUpload(categoria)
}

export async function adicionarCor(id: number, entrada: EntradaCor) {
    const veiculo = await buscarVeiculo(id)
    exigirNomeLivre(veiculo.cores, entrada.nome)

    const cor = await criarCor(veiculo.categoria, entrada)
    return salvarCores(veiculo, [...veiculo.cores, cor])
}

// Estoque, nome ou tom. Vendeu pelo WhatsApp = mandar a quantidade nova
export async function alterarCor(id: number, corId: string, alteracao: AlteracaoCor) {
    const veiculo = await buscarVeiculo(id)
    const cor = encontrarCor(veiculo, corId)
    const outras = veiculo.cores.filter((outra) => outra.id !== corId)

    if (alteracao.nome) exigirNomeLivre(outras, alteracao.nome)

    const alterada = {
        ...cor,
        ...alteracao,
        nome: alteracao.nome?.trim() ?? cor.nome,
        hex: alteracao.hex?.toLowerCase() ?? cor.hex,
    }
    return salvarCores(veiculo, trocarCor(veiculo.cores, alterada))
}

export async function removerCor(id: number, corId: string) {
    const veiculo = await buscarVeiculo(id)
    const cor = encontrarCor(veiculo, corId)

    if (veiculo.cores.length === 1) {
        throw regraViolada('O anúncio precisa de pelo menos uma cor. Para tirar do site, deixe o estoque em 0')
    }

    const atualizado = await salvarCores(veiculo, veiculo.cores.filter((outra) => outra.id !== corId))
    await fotosNaNuvem.removerImagens(publicIdsDe(cor.fotos))
    return atualizado
}

// ---------- Fotos de uma cor ----------

export async function adicionarFotoNaCor(id: number, corId: string, publicId: string) {
    const veiculo = await buscarVeiculo(id)
    const cor = encontrarCor(veiculo, corId)
    await exigirFotosNovas([publicId])

    const foto = await conferirFoto(veiculo.categoria, publicId)
    return salvarCores(veiculo, trocarCor(veiculo.cores, { ...cor, fotos: [...cor.fotos, foto] }))
}

// A primeira foto da cor é a capa dela: reordenar é mandar a lista inteira na ordem nova
export async function ordenarFotosDaCor(id: number, corId: string, publicIds: string[]) {
    const veiculo = await buscarVeiculo(id)
    const cor = encontrarCor(veiculo, corId)
    const fotoPorId = new Map(cor.fotos.map((foto) => [foto.publicId, foto]))
    const mesmaLista = publicIds.length === fotoPorId.size && publicIds.every((publicId) => fotoPorId.has(publicId))

    if (!mesmaLista) throw regraViolada('A nova ordem precisa ter exatamente as fotos atuais da cor')

    const fotos = publicIds.flatMap((publicId) => fotoPorId.get(publicId) ?? [])
    return salvarCores(veiculo, trocarCor(veiculo.cores, { ...cor, fotos }))
}

export async function removerFotoDaCor(id: number, corId: string, publicId: string) {
    const veiculo = await buscarVeiculo(id)
    const cor = encontrarCor(veiculo, corId)
    const fotos = cor.fotos.filter((foto) => foto.publicId !== publicId)

    if (fotos.length === cor.fotos.length) throw erroDeNegocio(404, 'Foto não encontrada nesta cor')
    if (fotos.length === 0) throw regraViolada('A cor precisa de pelo menos uma foto. Para tirar a cor, remova a cor')

    const atualizado = await salvarCores(veiculo, trocarCor(veiculo.cores, { ...cor, fotos }))
    await fotosNaNuvem.removerImagens([publicId])
    return atualizado
}
