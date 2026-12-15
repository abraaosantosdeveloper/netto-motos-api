import { defineConfig } from 'vitest/config'
import { AMBIENTE_DE_TESTE } from './tests/configuracao/ambiente.js'

export default defineConfig({
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts'],
        // Os testes não leem o .env: usam só valores falsos, definidos em tests/configuracao/ambiente.ts
        env: AMBIENTE_DE_TESTE,
        globalSetup: ['./tests/configuracao/preparar-banco.ts'],
        // Os testes de integração dividem um único banco; em paralelo, um apagaria os dados do outro
        fileParallelism: false,
    },
})
