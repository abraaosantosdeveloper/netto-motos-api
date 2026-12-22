export const CATEGORIAS = {
    moto: {
        nome: 'Motos novas'
    },

    moto_usada: {
        nome: 'Motos usadas'
    },

    bike_eletrica: {
        nome: 'Bikes elétricas'
    },

    carro: {
        nome: 'Carros usados'
    },
} as const

export type Categoria = keyof typeof CATEGORIAS

// Os logos ficam no site, em img/marcas/<slug>.png
export const MARCAS = {
    shineray: { nome: 'Shineray' },
    honda: { nome: 'Honda' },
    yamaha: { nome: 'Yamaha' },
    bajaj: { nome: 'Bajaj' },
    avelloz: { nome: 'Avelloz' },
    chevrolet: { nome: 'Chevrolet' },
    volkswagen: { nome: 'Volkswagen' },
    fiat: { nome: 'Fiat' },
    ford: { nome: 'Ford' },
    renault: { nome: 'Renault' },
    toyota: { nome: 'Toyota' },
    hyundai: { nome: 'Hyundai' },
    jeep: { nome: 'Jeep' },
    peugeot: { nome: 'Peugeot' },
    nissan: { nome: 'Nissan' },
} as const

export type Marca = keyof typeof MARCAS

// Só bike elétrica aceita marca digitada (fora da lista) ou nenhuma marca (null)
export const CATEGORIA_COM_MARCA_LIVRE = 'bike_eletrica' satisfies Categoria

const mesmoTexto = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// Quem digita "Shineray" recebe o slug da lista: a mesma marca nunca fica gravada de dois jeitos
export function normalizarMarca(marca: string | null) {
    if (marca === null) return null

    const digitada = marca.trim().replace(/\s+/g, ' ')
    const conhecida = Object.entries(MARCAS).find(([slug, { nome }]) => mesmoTexto(slug, digitada) || mesmoTexto(nome, digitada))

    return conhecida?.[0] ?? digitada
}
