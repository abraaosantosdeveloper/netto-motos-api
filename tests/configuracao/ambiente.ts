// Variáveis de ambiente dos testes automatizados. Nada aqui é segredo: são valores falsos,
// para os testes nunca usarem o Gmail, o Cloudinary nem o banco de desenvolvimento.
// O banco é o mesmo container do compose.yaml, mas num banco separado, terminado em _teste.
export const AMBIENTE_DE_TESTE = {
    NODE_ENV: 'test',
    DB_URL: 'postgres://netto:dev@localhost:5432/netto_motos_teste',
    ORIGENS_PERMITIDAS: 'https://nettomotos.com.br,https://www.nettomotos.com.br',
    WHATSAPP_CABO: '558199990000',
    WHATSAPP_PONTE_DOS_CARVALHOS: '5581988880000',
    SEGREDO_ACESSOS: 'segredo-falso-de-teste-com-mais-de-32-caracteres',
    CLOUDINARY_CLOUD_NAME: 'nuvem-de-teste',
    CLOUDINARY_API_KEY: 'chave-de-teste',
    CLOUDINARY_API_SECRET: 'segredo-de-teste',
    APP_EMAIL: 'painel@teste.local',
    APP_PASSWORD: 'senha-falsa',
    SESSAO_INATIVIDADE_MIN: '30',
    SESSAO_DURACAO_HORAS: '8',
}
