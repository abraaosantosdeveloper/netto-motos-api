import { v2 as cloudinary } from 'cloudinary'
import type { FastifyInstance } from 'fastify'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/db/knex.js'
import { buscarImagem, removerImagens, TAMANHO_MAXIMO_BYTES } from '../../src/modules/veiculos/cloudinary.js'
import { construirApp, entrarComoAdmin } from '../apoio/app.js'
import { fecharBanco, limparBanco } from '../apoio/banco.js'
import { EDICAO_MOTO, EDICAO_MOTO_USADA, MOTO, PASTA_MOTOS, PASTA_MOTOS_USADAS, cor, criarAdmin, criarVeiculo } from '../apoio/fabricas.js'

vi.mock('../../src/email/email.js', () => ({ enviarEmail: vi.fn(), verificarConexaoSmtp: vi.fn() }))

// A assinatura continua real (só calcula, não chama a rede); a consulta e a remoção na nuvem são simuladas
vi.mock('../../src/modules/veiculos/cloudinary.js', async (importOriginal) => ({
    ...await importOriginal<typeof import('../../src/modules/veiculos/cloudinary.js')>(),
    buscarImagem: vi.fn(),
    removerImagens: vi.fn(),
}))

const URL_BASE = '/api/admin/veiculos'
const AMANHA = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()

// Por padrão toda foto existe no Cloudinary, em JPG e pequena
function simularFotoNaNuvem(bytes = 500_000, formato = 'jpg') {
    vi.mocked(buscarImagem).mockImplementation(async (publicId) => ({
        publicId,
        url: `https://res.cloudinary.com/nuvem-de-teste/${publicId}.${formato}`,
        formato,
        bytes,
    }))
}

const entradaCor = (nome: string, fotos = [`${PASTA_MOTOS}${nome.toLowerCase()}-1`]) =>
    ({ nome, hex: '#222222', quantidade: 3, fotos })

let app: FastifyInstance
let cookies: Record<string, string>

beforeEach(async () => {
    vi.clearAllMocks()
    simularFotoNaNuvem()
    await limparBanco()
    await criarAdmin()
    app = await construirApp()
    cookies = await entrarComoAdmin(app)
})
afterEach(() => app.close())
afterAll(fecharBanco)

describe('acesso ao painel', () => {
    it('toda rota de veículos do painel exige sessão', async () => {
        const corId = '00000000-0000-4000-8000-000000000000'
        const rotas = [
            ['GET', URL_BASE],
            ['POST', URL_BASE],
            ['PUT', `${URL_BASE}/1`],
            ['DELETE', `${URL_BASE}/1`],
            ['PUT', `${URL_BASE}/1/promocao`],
            ['POST', `${URL_BASE}/fotos/assinatura`],
            ['POST', `${URL_BASE}/1/cores`],
            ['PATCH', `${URL_BASE}/1/cores/${corId}`],
            ['DELETE', `${URL_BASE}/1/cores/${corId}`],
            ['POST', `${URL_BASE}/1/cores/${corId}/fotos`],
        ] as const

        for (const [method, url] of rotas) {
            expect((await app.inject({ method, url, cookies: {} })).statusCode, `${method} ${url}`).toBe(401)
        }
    })
})

describe('cadastro', () => {
    it('cadastra com uma cor e as fotos dela, e gera o slug', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...EDICAO_MOTO, cor: entradaCor('Bege') } })
        const [bege] = resposta.json().cores

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json()).toMatchObject({ slug: 'shineray-jet-50-2026', disponivel: true })
        expect(bege).toMatchObject({ nome: 'Bege', hex: '#222222', fotos: [{ publicId: `${PASTA_MOTOS}bege-1` }] })
    })

    it('cadastra moto usada com quilometragem e fotos na pasta das motos usadas', async () => {
        const payload = { ...EDICAO_MOTO_USADA, cor: entradaCor('Preta', [`${PASTA_MOTOS_USADAS}preta-1`]) }

        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload })

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json()).toMatchObject({ categoria: 'moto_usada', slug: 'honda-cg-160-2021', km: 18500, condicao: 'seminova' })
    })

    it('moto usada exige a condição (seminova ou usada); as outras categorias não têm condição', async () => {
        const usada = (condicao: unknown) => ({ ...EDICAO_MOTO_USADA, condicao, cor: entradaCor('Preta', [`${PASTA_MOTOS_USADAS}preta-1`]) })

        for (const condicao of [null, 'nova']) {
            expect((await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: usada(condicao) })).statusCode).toBe(400)
        }
        const nova = { ...EDICAO_MOTO, condicao: 'usada', cor: entradaCor('Bege') }
        expect((await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: nova })).statusCode).toBe(400)
    })

    it('recusa moto usada com foto da pasta das motos novas', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...EDICAO_MOTO_USADA, cor: entradaCor('Preta') } })

        expect(resposta.statusCode).toBe(422)
    })

    it('não aceita cor sem foto', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...EDICAO_MOTO, cor: entradaCor('Bege', []) } })

        expect(resposta.statusCode).toBe(400)
    })

    it('anúncio derivado com dado diferente vira outro anúncio, com slug próprio', async () => {
        await criarVeiculo()

        const derivado = { ...EDICAO_MOTO, versao: 'SX', cor: entradaCor('Bege') }
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: derivado })

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json().slug).toBe('shineray-jet-50-sx-2026')
    })

    it('não repete o slug de um anúncio que já existe', async () => {
        await criarVeiculo()

        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...EDICAO_MOTO, cor: entradaCor('Bege') } })

        expect(resposta.json().slug).toBe('shineray-jet-50-2026-2')
    })

    it('recusa ficha de outra categoria e campo não declarado', async () => {
        const fichaDeCarro = { ...EDICAO_MOTO, cor: entradaCor('Bege'), fichaTecnica: { motor: '1.0', cambio: 'manual', combustivel: 'flex', portas: 4 } }

        const fichaErrada = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: fichaDeCarro })
        const campoExtra = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...EDICAO_MOTO, cor: entradaCor('Bege'), disponivel: true } })

        expect(fichaErrada.statusCode).toBe(400)
        expect(campoExtra.statusCode).toBe(400)
    })
})

describe('ficha da bike elétrica', () => {
    const PASTA_BIKES = 'netto-motos/bikes_eletricas/'
    const FICHA_BIKE = { potenciaW: 800, tipoBateria: 'litio', bateriaV: 48, bateriaAh: 20, autonomiaKm: 40, velocidadeMaxKmh: 32 }
    const bike = (fichaTecnica: Record<string, unknown>) => ({
        ...EDICAO_MOTO,
        categoria: 'bike_eletrica',
        modelo: 'Scooter X',
        fichaTecnica,
        cor: entradaCor('Preta', [`${PASTA_BIKES}preta-1`]),
    })

    it('guarda o tipo da bateria e aceita 0 em potência, volts e amperes (não informado)', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: bike({ ...FICHA_BIKE, potenciaW: 0, tipoBateria: 'chumbo_acido', bateriaV: 0, bateriaAh: 0 }) })

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json().fichaTecnica).toMatchObject({ potenciaW: 0, tipoBateria: 'chumbo_acido', bateriaV: 0, bateriaAh: 0 })
    })

    it('potência e bateria são opcionais', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: bike({ autonomiaKm: 40, velocidadeMaxKmh: 32 }) })

        expect(resposta.statusCode).toBe(201)
    })

    it('guarda a autonomia testada ao lado da autonomia do manual', async () => {
        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: bike({ ...FICHA_BIKE, autonomiaTestadaKm: 35 }) })

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json().fichaTecnica).toMatchObject({ autonomiaKm: 40, autonomiaTestadaKm: 35 })
    })

    it('recusa tipo de bateria fora da lista e valores negativos', async () => {
        const respostas = await Promise.all([
            { ...FICHA_BIKE, tipoBateria: 'nuclear' },
            { ...FICHA_BIKE, potenciaW: -1 },
            { ...FICHA_BIKE, bateriaV: -48 },
            { ...FICHA_BIKE, bateriaAh: -1 },
        ].map((ficha) => app.inject({ method: 'POST', url: URL_BASE, cookies, payload: bike(ficha) })))

        expect(respostas.map((resposta) => resposta.statusCode)).toEqual([400, 400, 400, 400])
    })
})

describe('marca da bike elétrica', () => {
    const bike = (marca?: unknown) => ({
        ...EDICAO_MOTO,
        categoria: 'bike_eletrica',
        marca,
        modelo: 'Scooter X',
        fichaTecnica: { autonomiaKm: 40, velocidadeMaxKmh: 32 },
    })
    const cadastrar = (edicao: object, foto = 'netto-motos/bikes_eletricas/preta-1') =>
        app.inject({ method: 'POST', url: URL_BASE, cookies, payload: { ...edicao, cor: entradaCor('Preta', [foto]) } })

    it('aceita ficar sem marca, e o slug sai só com o modelo', async () => {
        const nula = await cadastrar(bike(null))
        const ausente = await cadastrar(bike(), 'netto-motos/bikes_eletricas/preta-2')

        expect(nula.statusCode).toBe(201)
        expect(nula.json()).toMatchObject({ marca: null, slug: 'scooter-x-2026' })
        expect(ausente.json()).toMatchObject({ marca: null, slug: 'scooter-x-2026-2' })
    })

    it('aceita marca digitada, e a que já está na lista vira o slug dela', async () => {
        const nova = await cadastrar(bike('  Two   Dogs '))
        const conhecida = await cadastrar(bike('SHINERAY'), 'netto-motos/bikes_eletricas/preta-2')

        expect(nova.json()).toMatchObject({ marca: 'Two Dogs', slug: 'two-dogs-scooter-x-2026' })
        expect(conhecida.json().marca).toBe('shineray')
    })

    it('a edição tira e devolve a marca', async () => {
        const { id } = (await cadastrar(bike('Two Dogs'))).json()
        const editar = (marca: unknown) => app.inject({ method: 'PUT', url: `${URL_BASE}/${id}`, cookies, payload: bike(marca) })

        expect((await editar(null)).json().marca).toBeNull()
        expect((await editar('Honda')).json().marca).toBe('honda')
    })

    it('recusa marca vazia, só com espaços ou longa demais', async () => {
        for (const marca of ['', '   ', 'a'.repeat(41)]) {
            expect((await cadastrar(bike(marca))).statusCode).toBe(400)
        }
    })

    it('nas outras categorias a marca continua obrigatória e da lista', async () => {
        for (const marca of [null, undefined, 'Two Dogs']) {
            expect((await cadastrar({ ...EDICAO_MOTO, marca }, `${PASTA_MOTOS}preta-1`)).statusCode).toBe(400)
        }
    })

    it('o banco recusa moto sem marca, mesmo fora da API', async () => {
        await expect(criarVeiculo({ marca: null })).rejects.toThrow('veiculo_marca_obrigatoria')
    })
})

describe('edição', () => {
    it('não deixa mudar a categoria do anúncio', async () => {
        const veiculo = await criarVeiculo()
        const comoBike = {
            ...EDICAO_MOTO,
            categoria: 'bike_eletrica',
            fichaTecnica: { potenciaW: 800, tipoBateria: 'litio', bateriaV: 48, bateriaAh: 20, autonomiaKm: 40, velocidadeMaxKmh: 32 },
        }

        const resposta = await app.inject({ method: 'PUT', url: `${URL_BASE}/${veiculo.id}`, cookies, payload: comoBike })

        expect(resposta.statusCode).toBe(422)
    })

    it('responde 404 ao editar um veículo que não existe', async () => {
        const resposta = await app.inject({ method: 'PUT', url: `${URL_BASE}/999`, cookies, payload: EDICAO_MOTO })

        expect(resposta.statusCode).toBe(404)
    })
})

describe('cores', () => {
    it('adiciona uma cor nova com as fotos dela', async () => {
        const veiculo = await criarVeiculo()

        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/${veiculo.id}/cores`, cookies, payload: entradaCor('Bege') })

        expect(resposta.statusCode).toBe(201)
        expect(resposta.json().cores.map((item: { nome: string }) => item.nome)).toEqual(['Preta', 'Vermelha', 'Bege'])
    })

    it('recusa nome de cor repetido, sem diferenciar maiúsculas', async () => {
        const veiculo = await criarVeiculo()

        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/${veiculo.id}/cores`, cookies, payload: entradaCor('PRETA') })

        expect(resposta.statusCode).toBe(422)
    })

    it('recusa foto que já está em outra cor do anúncio', async () => {
        const veiculo = await criarVeiculo()
        const fotoDaPreta = veiculo.cores[0]?.fotos[0]?.publicId ?? ''

        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/${veiculo.id}/cores`, cookies, payload: entradaCor('Bege', [fotoDaPreta]) })

        expect(resposta.statusCode).toBe(409)
    })

    it('recusa foto que já está em outro anúncio, para a exclusão de um não apagar a foto do outro', async () => {
        const outro = await criarVeiculo()
        const fotoDoOutro = outro.cores[0]?.fotos[0]?.publicId ?? ''
        const derivado = { ...EDICAO_MOTO, versao: 'SX', cor: entradaCor('Bege', [fotoDoOutro]) }

        const resposta = await app.inject({ method: 'POST', url: URL_BASE, cookies, payload: derivado })

        expect(resposta.statusCode).toBe(409)
    })

    it('zerar o estoque de todas as cores tira o anúncio da vitrine', async () => {
        const veiculo = await criarVeiculo({ cores: [cor('Preta', 1)] })
        const corId = veiculo.cores[0]?.id

        const resposta = await app.inject({ method: 'PATCH', url: `${URL_BASE}/${veiculo.id}/cores/${corId}`, cookies, payload: { quantidade: 0 } })
        const vitrine = await app.inject({ method: 'GET', url: `/api/veiculos/${veiculo.slug}` })

        expect(resposta.json().disponivel).toBe(false)
        expect(vitrine.statusCode).toBe(404)
    })

    it('recusa quantidade negativa e hex inválido', async () => {
        const veiculo = await criarVeiculo()
        const url = `${URL_BASE}/${veiculo.id}/cores/${veiculo.cores[0]?.id}`

        const negativa = await app.inject({ method: 'PATCH', url, cookies, payload: { quantidade: -1 } })
        const hexInvalido = await app.inject({ method: 'PATCH', url, cookies, payload: { hex: 'preto' } })

        expect(negativa.statusCode).toBe(400)
        expect(hexInvalido.statusCode).toBe(400)
    })

    it('remover uma cor apaga as fotos dela na nuvem, mas a última cor não sai', async () => {
        const veiculo = await criarVeiculo()
        const [preta, vermelha] = veiculo.cores

        const removida = await app.inject({ method: 'DELETE', url: `${URL_BASE}/${veiculo.id}/cores/${vermelha?.id}`, cookies })
        const ultima = await app.inject({ method: 'DELETE', url: `${URL_BASE}/${veiculo.id}/cores/${preta?.id}`, cookies })

        expect(removida.statusCode).toBe(200)
        expect(removerImagens).toHaveBeenCalledWith([vermelha?.fotos[0]?.publicId])
        expect(ultima.statusCode).toBe(422)
    })

    it('o banco recusa cor sem foto, mesmo fora da API', async () => {
        const veiculo = await criarVeiculo()
        const semFoto = JSON.stringify([{ id: 'x', nome: 'Preta', hex: '#000000', quantidade: 1, fotos: [] }])

        await expect(db('veiculo').where({ id: veiculo.id }).update({ cores: semFoto })).rejects.toMatchObject({ code: '23514' })
    })
})

describe('fotos de uma cor (Cloudinary)', () => {
    it('a assinatura é calculada pelo servidor, com public_id, pasta e formatos definidos por ele', async () => {
        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/fotos/assinatura`, cookies, payload: { categoria: 'moto' } })
        const { timestamp, publicId, pasta, formatosPermitidos, assinatura, ...resto } = resposta.json()
        const parametros = { timestamp, public_id: publicId, asset_folder: pasta, allowed_formats: formatosPermitidos }

        expect(resposta.statusCode).toBe(200)
        expect(pasta).toBe('netto-motos/motos')
        expect(publicId.startsWith(PASTA_MOTOS)).toBe(true)
        expect(formatosPermitidos).toBe('jpg,png,webp')
        expect(assinatura).toBe(cloudinary.utils.api_sign_request(parametros, process.env.CLOUDINARY_API_SECRET ?? ''))
        expect(JSON.stringify(resto)).not.toContain(process.env.CLOUDINARY_API_SECRET)
    })

    it('moto usada tem pasta própria no Cloudinary', async () => {
        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/fotos/assinatura`, cookies, payload: { categoria: 'moto_usada' } })

        expect(resposta.json().pasta).toBe('netto-motos/motos_usadas')
        expect(resposta.json().publicId.startsWith(PASTA_MOTOS_USADAS)).toBe(true)
    })

    it('recusa foto fora da pasta da categoria, sem consultar a nuvem', async () => {
        const veiculo = await criarVeiculo()

        const resposta = await app.inject({
            method: 'POST',
            url: `${URL_BASE}/${veiculo.id}/cores/${veiculo.cores[0]?.id}/fotos`,
            cookies,
            payload: { publicId: 'netto-motos/carros/qualquer' },
        })

        expect(resposta.statusCode).toBe(422)
        expect(buscarImagem).not.toHaveBeenCalled()
    })

    it('apaga da nuvem e recusa a foto acima de 8 MB', async () => {
        const veiculo = await criarVeiculo()
        const publicId = `${PASTA_MOTOS}grande`
        simularFotoNaNuvem(TAMANHO_MAXIMO_BYTES + 1)

        const resposta = await app.inject({ method: 'POST', url: `${URL_BASE}/${veiculo.id}/cores/${veiculo.cores[0]?.id}/fotos`, cookies, payload: { publicId } })

        expect(resposta.statusCode).toBe(422)
        expect(removerImagens).toHaveBeenCalledWith([publicId])
    })

    it('a última foto de uma cor não sai', async () => {
        const veiculo = await criarVeiculo()
        const preta = veiculo.cores[0]

        const resposta = await app.inject({
            method: 'DELETE',
            url: `${URL_BASE}/${veiculo.id}/cores/${preta?.id}/fotos`,
            cookies,
            query: { publicId: preta?.fotos[0]?.publicId ?? '' },
        })

        expect(resposta.statusCode).toBe(422)
        expect(removerImagens).not.toHaveBeenCalled()
    })

    it('excluir o veículo apaga as fotos de todas as cores na nuvem', async () => {
        const veiculo = await criarVeiculo()
        const todas = MOTO.cores.flatMap((item) => item.fotos.map((foto) => foto.publicId))

        const resposta = await app.inject({ method: 'DELETE', url: `${URL_BASE}/${veiculo.id}`, cookies })

        expect(resposta.statusCode).toBe(204)
        expect(removerImagens).toHaveBeenCalledWith(todas)
    })
})

describe('promoção', () => {
    it('cria e remove a promoção', async () => {
        const veiculo = await criarVeiculo()
        const url = `${URL_BASE}/${veiculo.id}/promocao`

        const criada = await app.inject({ method: 'PUT', url, cookies, payload: { precoPromocionalCentavos: 800000, promocaoAte: AMANHA } })
        const removida = await app.inject({ method: 'DELETE', url, cookies })

        expect(criada.json().precoPromocionalCentavos).toBe(800000)
        expect(removida.json()).toMatchObject({ precoPromocionalCentavos: null, promocaoAte: null })
    })

    it('recusa preço promocional maior que o normal ou data no passado', async () => {
        const veiculo = await criarVeiculo()
        const url = `${URL_BASE}/${veiculo.id}/promocao`
        const ontem = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

        const maisCara = await app.inject({ method: 'PUT', url, cookies, payload: { precoPromocionalCentavos: MOTO.precoCentavos, promocaoAte: AMANHA } })
        const vencida = await app.inject({ method: 'PUT', url, cookies, payload: { precoPromocionalCentavos: 800000, promocaoAte: ontem } })

        expect(maisCara.statusCode).toBe(422)
        expect(vencida.statusCode).toBe(422)
    })
})
