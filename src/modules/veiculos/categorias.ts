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
