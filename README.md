# Netto Motos - API

API da loja Netto Motos. Ela atende duas partes:

- a **vitrine pública** do site (https://nettomotos.com.br, GitHub Pages), que só lê dados;
- o **painel do lojista** (`/admin/`), servido por esta mesma API, onde o administrador cadastra os veículos.

Stack: Node 26, TypeScript, Fastify 5, Knex + PostgreSQL, Zod (variáveis de ambiente), Cloudinary (fotos), Nodemailer/Gmail (código de login) e Vitest (testes).

---

## Sumário

1. [Como rodar](#1-como-rodar)
2. [Variáveis de ambiente](#2-variáveis-de-ambiente)
3. [Estrutura de pastas](#3-estrutura-de-pastas)
4. [Regras gerais da API](#4-regras-gerais-da-api)
5. [Rotas públicas (vitrine)](#5-rotas-públicas-vitrine)
6. [Login do painel](#6-login-do-painel)
7. [Painel: veículos, cores, fotos e promoção](#7-painel-veículos-cores-fotos-e-promoção)
   - [Condição da moto usada](#71-condição-da-moto-usada)
8. [Banco de dados](#8-banco-de-dados)
9. [Testes](#9-testes)
10. [Deploy na Vercel](#10-deploy-na-vercel)
11. [Erros comuns](#11-erros-comuns)

---

## 1. Como rodar

```bash
docker compose up -d        # Postgres 17 (usuário netto, senha dev, banco netto_motos)
npm install
cp .env.example .env        # e preencha os valores (seção 2)
npm run db:migrar           # cria as tabelas
npm run db:seed             # cria o admin inicial (ADMIN_*)
npm run dev                 # http://localhost:3000 (painel em /admin/)
```

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe a API com recarga automática, lendo o `.env` |
| `npm run build` / `npm start` | Compila para `dist/` e roda a versão compilada |
| `npm run typecheck` | Confere os tipos sem gerar arquivos |
| `npm run lint` / `lint:fix` | ESLint (aspas simples, sem ponto e vírgula) |
| `npm test` | Vitest (precisa do Postgres do compose) |
| `npm run db:migrar` / `db:desfazer` | Aplica ou desfaz a última leva de migrations |
| `npm run db:seed` | Cria o admin inicial |

---

## 2. Variáveis de ambiente

Todas são lidas e validadas **uma vez, ao subir a API**, em `src/config.ts` (Zod). Se uma obrigatória faltar ou vier no formato errado, a API **não sobe**, e o log mostra o nome da variável (veja a seção 11).

| Variável | Obrigatória | Formato / padrão | Para que serve |
|---|---|---|---|
| `PORTA` | não | número, padrão `3000` | Porta local |
| `NODE_ENV` | não | `development`, `production` ou `test` | Em `production` liga o `trustProxy` (IP real atrás da Vercel) |
| `DB_URL` | sim | URL `postgres://...` | Banco de dados |
| `ORIGENS_PERMITIDAS` | não | lista separada por vírgula | Sites que podem chamar a API pelo navegador. Produção: `https://nettomotos.com.br,https://www.nettomotos.com.br,https://administracao.nettomotos.com.br` + a origem do GitHub Pages |
| `WHATSAPP_CABO` | sim | só dígitos, `55` + DDD + número (12 ou 13 dígitos) | WhatsApp da unidade Cabo de Sto. Agostinho. Hoje: `5581989093979` |
| `WHATSAPP_PONTE_DOS_CARVALHOS` | sim | igual ao de cima | WhatsApp da unidade Pte. dos Carvalhos. Hoje: `5581991805442` |
| `SEGREDO_ACESSOS` | sim | 32 caracteres ou mais | Chave do HMAC que anonimiza o visitante no contador de "Mais procurados" |
| `CLOUDINARY_CLOUD_NAME` | sim | texto | Conta do Cloudinary |
| `CLOUDINARY_API_KEY` | sim | texto | Chave do Cloudinary |
| `CLOUDINARY_API_SECRET` | sim | texto | Segredo do Cloudinary (assina os uploads) |
| `SMTP_HOST` | não | padrão `smtp.gmail.com` | Servidor de e-mail |
| `SMTP_PORTA` | não | padrão `465` (TLS direto) | Porta do e-mail |
| `APP_EMAIL` | sim | e-mail | Conta que envia o código de login |
| `APP_PASSWORD` | sim | texto | Senha de app do Gmail (16 letras) |
| `SESSAO_INATIVIDADE_MIN` | não | inteiro > 0, padrão `30` | Minutos sem uso até a sessão do painel expirar |
| `SESSAO_DURACAO_HORAS` | não | inteiro > 0, padrão `8` | Duração máxima da sessão, mesmo com uso |
| `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` | só no seed | senha de 12 a 72 caracteres | Admin criado pelo `npm run db:seed`. A API não lê essas variáveis |

Regras:

- Os números de WhatsApp das unidades também ficam em `js/config.js` do site (`UNIDADES`). Se um número mudar, troque **nos dois lugares**.
- O `.env` nunca vai para o git. Os testes não leem o `.env` (seção 9).

---

## 3. Estrutura de pastas

```
src/
  server.ts            entrada: só chama listen (a Vercel procura o arquivo que importa 'fastify')
  aplicacao.ts         construirApp(): plugins, segurança, erros e rotas (usado também nos testes)
  config.ts            variáveis de ambiente validadas com Zod
  erros.ts             erroDeNegocio(status, mensagem)
  db/                  knex.ts, knexfile.ts, migrations/, seeds/
  email/               envio de e-mail (Nodemailer)
  modules/
    admin/             login em 2 etapas, sessão, bloqueio
    veiculos/          vitrine pública, CRUD do painel, cores, fotos, promoção, WhatsApp
    acessos/           contador de "Mais procurados"
    seo/               sitemap dos veículos
admin/                 painel (HTML/CSS/JS estático servido em /admin/)
tests/                 unidade/, integracao/, apoio/, configuracao/
```

Convenções: nomes em português, camelCase no código e snake_case no banco (a conversão é automática em `db/knex.ts`), aspas simples e sem ponto e vírgula.

---

## 4. Regras gerais da API

1. **Formato de erro único.** Todo erro responde `{ "mensagem": "..." }`.
2. **Só o erro de regra de negócio mostra a própria mensagem.** Erros criados com `erroDeNegocio(status, mensagem)` chegam ao usuário como foram escritos. Os outros viram mensagens genéricas: 400 "Requisição inválida", 404 "Não encontrado", 429 "Muitas requisições..." e 5xx "Erro interno...". Detalhes internos e textos em inglês nunca saem.
3. **Campo a mais é recusado.** Todo corpo e query têm JSON Schema com `additionalProperties: false`, e o Ajv roda com `removeAdditional: false`. Um campo que não está no schema gera 400, em vez de ser ignorado em silêncio.
4. **Origem não permitida = 403.** Um navegador de outra origem é barrado antes de qualquer rota, inclusive no preflight do CORS. Sem cabeçalho `Origin` (curl, navegação direta), a requisição segue normalmente.
5. **Limite de requisições:** 120 por minuto por IP no geral, 30 por minuto no contador de acesso e 10 por minuto nas rotas de login. O limite fica em memória e vale por instância na Vercel. A proteção real do login é o bloqueio por conta no banco.
6. **Cabeçalhos de segurança** pelo helmet. A CSP libera só o Cloudinary (imagens e upload) e o Google Fonts para o painel.
7. **Log mínimo:** só o método e o endereço. IP, cookies e cabeçalhos não são registrados.
8. **Dinheiro em centavos inteiros** (`precoCentavos: 1499000` = R$ 14.990,00) e **datas em ISO 8601 UTC**.
9. **Rotas:** a raiz `/` redireciona para `/admin/`, e o painel responde com `X-Robots-Tag: noindex`.

---

## 5. Rotas públicas (vitrine)

Prefixo `/api`. Nenhuma pede login. Só aparecem veículos **disponíveis**, ou seja, com pelo menos uma cor com estoque.

| Rota | Resposta |
|---|---|
| `GET /api/saude` | `{ status: 'ok' }` |
| `GET /api/inicio` | `{ ofertas, maisProcurados, novidades }`, até 8 itens em cada |
| `GET /api/veiculos` | `{ itens, total, pagina, porPagina }`, 12 por página |
| `GET /api/veiculos/:slug` | detalhe do veículo, ou 404 |
| `GET /api/cores?categoria=` | cores com estoque para o filtro do catálogo |
| `POST /api/veiculos/:slug/acesso` | sempre 204 |
| `GET /sitemap-veiculos.xml` | sitemap das páginas de veículo do site |

Regras da vitrine:

1. **Filtros de `GET /api/veiculos`:** `categoria` (`moto`, `moto_usada`, `bike_eletrica`, `carro`), `marca` (slug, ex.: `shineray`), `cor` (nome, sem diferenciar maiúsculas), `precoMinimo` e `precoMaximo` (centavos), `busca` e `pagina`. Filtro desconhecido gera 400.
   - **`busca`** (até 60 caracteres, não pode ser só espaço): o texto é dividido em palavras e **cada palavra** precisa aparecer em marca, modelo, versão ou ano, sem diferenciar maiúsculas (`honda 2021` acha a CG 2021 da Honda). `%` e `_` contam como letras, não como curinga. É o que a busca do cabeçalho do site usa.
2. **Ordem:** os mais novos primeiro (`criadoEm`).
3. **Capa:** é a 1ª foto da 1ª cor com estoque. Com o filtro `cor=`, a capa passa a ser a foto dessa cor.
4. **Ofertas:** promoções vigentes, ordenadas pela que acaba primeiro. **Novidades:** os últimos cadastrados.
5. **Promoção vencida não aparece.** Depois de `promocaoAte`, o preço promocional some da resposta sozinho, sem precisar de rotina.
6. **A quantidade em estoque nunca sai na API pública.** Cada cor mostra só `disponivel: true/false`.
7. **Cores no detalhe:** `cores: [{ id, nome, hex, disponivel, fotos: [{ url }], whatsapp: [{ unidade, link }] }]`. O `publicId` do Cloudinary nunca sai.
8. **WhatsApp por unidade:** cada cor traz um link por unidade (`cabo` e `ponte-dos-carvalhos`), no formato `https://wa.me/<número>?text=<mensagem>`. A mensagem é montada pela API e cita o veículo, a cor, o ano, o km e o preço atual. O número vem de `WHATSAPP_CABO` e de `WHATSAPP_PONTE_DOS_CARVALHOS`, e as unidades ficam em `src/modules/veiculos/unidades.ts`. O site mostra a janela "Escolha a unidade" com esses links.
9. **Mais procurados:** os 8 veículos com mais visitantes únicos nos últimos 7 dias. Cada visitante conta 1 vez por dia e por veículo.
10. **Visitante anônimo:** o visitante é guardado só como `HMAC-SHA256(dia|ip|userAgent)` com `SEGREDO_ACESSOS`. O dia funciona como sal, então o mesmo visitante vira outro hash no dia seguinte. Acessos com mais de 30 dias são apagados.
11. **O contador responde 204 mesmo para slug inexistente**, para não servir de teste de quais endereços existem.
12. **Financiamento não tem rota:** o site monta a mensagem e abre o WhatsApp, e nada é salvo.
13. **Sitemap:** fica com cache de 1 hora, e o `robots.txt` do site aponta para ele.

---

## 6. Login do painel

Prefixo `/api/admin`. O login tem duas etapas: senha e depois um código por e-mail.

| Rota | Corpo | Respostas |
|---|---|---|
| `POST /login` | `{ email, senha }` | 202 `{ etapa: 'codigo' }` · 401 · 429 com `Retry-After` |
| `POST /login/codigo` | `{ email, codigo }` | 200 `{ nome, email }` + cookie · 401 · 429 |
| `GET /sessao` | — | 200 `{ nome, email }` · 401 |
| `POST /logout` | — | 204, sempre |

Regras:

1. **Admins só pelo seed.** Não existe rota nem tela para criar admin. Isso foi uma decisão para reduzir a superfície de ataque.
2. **Senha:** bcrypt com custo 12, de 1 a 72 caracteres (o bcrypt só usa 72 bytes). O e-mail é normalizado (minúsculas, sem espaços).
3. **Código (MFA):** 6 dígitos, enviado por e-mail e válido por **10 minutos**. Só o hash SHA-256 dele fica no banco. Um código novo substitui o anterior.
4. **Bloqueio:** a **5ª falha seguida**, de senha ou de código, bloqueia a conta por **15 minutos** e zera o contador. Durante o bloqueio, a resposta é 429 com `Retry-After` em segundos. Um login completo também zera o contador.
5. **E-mail inexistente responde igual a senha errada** (401) e leva o mesmo tempo, porque a senha é conferida contra um hash falso. Assim a API não revela quais e-mails existem.
6. **Sessão:** cookie `__Host-nm_admin` com `HttpOnly`, `Secure`, `SameSite=Strict` e `Path=/`. O token é aleatório, e só o hash dele fica no banco. A sessão expira com 30 minutos sem uso (`SESSAO_INATIVIDADE_MIN`) ou com 8 horas no total (`SESSAO_DURACAO_HORAS`), o que vier primeiro. Sessões vencidas são apagadas a cada login.
7. **Todas as rotas de `/api/admin/veiculos` exigem sessão válida**, e sem ela respondem 401.

---

## 7. Painel: veículos, cores, fotos e promoção

Prefixo `/api/admin/veiculos`. Todas as rotas exigem sessão.

| Rota | O que faz |
|---|---|
| `GET /?pagina=&tamanho=` | Lista tudo, inclusive sem estoque (20 por página, no máximo 50), ordenado pela última alteração |
| `GET /:id` | Um veículo |
| `POST /` | Cadastra um veículo **com a primeira cor** (201) |
| `PUT /:id` | Edita os dados do veículo (não mexe em cores nem promoção) |
| `DELETE /:id` | Exclui o veículo e apaga as fotos no Cloudinary (204) |
| `PUT /:id/promocao` | `{ precoPromocionalCentavos, promocaoAte }` |
| `DELETE /:id/promocao` | Tira a promoção |
| `POST /fotos/assinatura` | `{ categoria }` → assinatura para enviar uma foto ao Cloudinary |
| `POST /:id/cores` | Adiciona uma cor (201) |
| `PATCH /:id/cores/:corId` | Altera nome, hex ou quantidade |
| `DELETE /:id/cores/:corId` | Remove a cor e as fotos dela |
| `POST /:id/cores/:corId/fotos` | `{ publicId }` → adiciona uma foto à cor (201) |
| `PUT /:id/cores/:corId/fotos` | `{ publicIds }` → nova ordem das fotos (a 1ª é a capa) |
| `DELETE /:id/cores/:corId/fotos?publicId=` | Remove uma foto da cor |

### Veículo

1. **Campos obrigatórios:** `categoria`, `marca` (opcional só em `bike_eletrica`), `modelo`, `ano` (1950 a 2100), `precoCentavos` (> 0) e `fichaTecnica`. São opcionais `versao` (até 80), `descricao` (até 5000) e `km` (padrão 0).
2. **Categorias:** `moto` (Motos novas), `moto_usada` (Motos usadas), `bike_eletrica` (Bikes elétricas) e `carro` (Carros usados).
3. **Marcas aceitas** (`src/modules/veiculos/categorias.ts`): shineray, honda, yamaha, bajaj, avelloz, chevrolet, volkswagen, fiat, ford, renault, toyota, hyundai, jeep, peugeot e nissan. Uma marca fora da lista gera 400, **menos em `bike_eletrica`**: ali a marca pode ser digitada (até 40 caracteres) ou ficar `null` (não informada, e o site não a mostra). Marca da lista digitada à mão vira o slug dela (`Shineray` → `shineray`).
4. **A ficha técnica depende da categoria.** Cada categoria tem o seu schema, e um campo de outra categoria gera 400:
   - **moto / moto_usada:** `cilindradaCc`, `potenciaCv`, `combustivel` (`gasolina`/`flex`), `partida` (`eletrica`/`pedal`/`eletrica_e_pedal`) e `tanqueLitros`;
   - **bike_eletrica:** `autonomiaKm` (a do manual), `velocidadeMaxKmh` e, opcionais, `autonomiaTestadaKm` (a medida pela loja), `potenciaW`, `tipoBateria` (`litio`/`litio_ferro_fosfato`/`chumbo_acido`/`grafeno`/`niquel`/`outro`), `bateriaV`, `bateriaAh` e `recargaHoras`. Potência e bateria aceitam 0 (o lojista não sabe): vazio ou 0 não aparece no site;
   - **carro:** `motor`, `cambio` (`manual`/`automatico`), `combustivel` (flex, gasolina, etanol, diesel, hibrido, eletrico), `portas` (2 a 5) e, opcional, `finalPlaca` (só o último dígito, nunca a placa inteira).
5. **Slug automático:** gerado de marca + modelo + versão + ano, sem acentos, em minúsculas e com hífens (`shineray-jet-125-ss-2026`). Se já existir, ganha `-2`, `-3` e assim por diante. Se dois cadastros simultâneos disputarem o mesmo slug, um deles recebe 409.
6. **A categoria não muda depois de publicada** (422), porque as fotos ficam na pasta da categoria. Para mudar, é preciso cadastrar outro anúncio.
7. **Modelo derivado = anúncio novo.** Se qualquer dado do modelo mudar (ex.: Jet 125 S → Jet 125 SX), é outro anúncio. Se só entrar uma cor nova, ela vai no mesmo anúncio (`POST /:id/cores`). O painel abre o cadastro já preenchido.
8. **`disponivel` é calculado pelo banco** (coluna gerada): é verdadeiro quando alguma cor tem quantidade > 0. Para tirar um anúncio do site, basta zerar o estoque.

### Cores

9. **Cada cor tem** `id` (uuid), `nome` (até 40), `hex` (`#rrggbb`), `quantidade` (≥ 0) e **fotos próprias**. As fotos de uma cor só aparecem nessa cor.
10. **Não existe cor sem foto.** Isso vale no schema (mínimo de 1 foto), no serviço e no banco (CHECK `veiculo_cor_com_foto`).
11. **O anúncio nasce com uma cor** (`cor` no `POST /`), e as outras entram uma por vez.
12. **Nome de cor repetido no mesmo anúncio é recusado** (422), sem diferenciar maiúsculas.
13. **O anúncio precisa de pelo menos uma cor.** Para removê-lo do site, deixe o estoque em 0 (422 ao tentar remover a última cor).
14. **Limites:** até 30 cores por anúncio e 15 fotos por cor.

### Fotos (Cloudinary)

15. **Upload direto do navegador, assinado pela API.** O painel pede `POST /fotos/assinatura` com a categoria. A API decide o `public_id` (`<pasta>/<uuid>`), a pasta e os formatos. O navegador só envia o arquivo.
16. **Pastas por categoria:** `netto-motos/motos`, `netto-motos/motos_usadas`, `netto-motos/bikes_eletricas` e `netto-motos/carros`. Uma foto fora da pasta da categoria do anúncio é recusada (422).
17. **Conferência depois do upload:** antes de guardar, a API consulta a foto no Cloudinary. Ela precisa existir, ser **JPG, PNG ou WebP** e ter **até 8 MB**. Se não passar, a API apaga a foto de lá e responde 422.
18. **Uma foto pertence a uma só cor de um só anúncio.** Reaproveitar a foto de outro anúncio gera 409, porque apagar um anúncio quebraria a imagem do outro.
19. **A ordem importa:** a 1ª foto da cor é a capa dela. A nova ordem precisa ter exatamente as mesmas fotos (422).
20. **A cor precisa de pelo menos uma foto** (422 ao tentar remover a última).
21. **Excluir um veículo ou uma cor apaga as fotos no Cloudinary.**

### Promoção

22. `precoPromocionalCentavos` precisa ser **menor** que o preço normal, e `promocaoAte` precisa estar **no futuro** (422).
23. Ao editar o preço normal, ele não pode ficar abaixo ou igual ao promocional vigente (422).
24. O banco garante que preço promocional e data andam juntos. Depois da data, a promoção some sozinha da vitrine.

### Códigos de resposta do painel

| Código | Quando |
|---|---|
| 400 | Corpo, query ou parâmetro fora do schema |
| 401 | Sem sessão |
| 404 | Veículo, cor ou foto não encontrados |
| 409 | Foto já usada em outro anúncio, ou slug disputado ao mesmo tempo |
| 422 | Regra de negócio (as mensagens acima) |

---

## 7.1 Condição da moto usada

1. `condicao` (`seminova` ou `usada`) é **obrigatória em `moto_usada`** e tem de ser **null nas outras categorias** (400). Ela sai no painel e na vitrine (`condicao` no resumo e no detalhe), e o site a mostra junto do ano e do km.

---

## 8. Banco de dados

- Migrations em `src/db/migrations`:
  - `001` veículo;
  - `002` admin;
  - `003` sessão;
  - `004` acessos;
  - `005` cores com hex e fotos;
  - `006` categoria moto usada;
  - `007` condição da moto usada (`veiculo.condicao`);
  - `008` marca opcional na bike elétrica (o CHECK `veiculo_marca_obrigatoria` a exige nas outras).
- O código usa camelCase e o banco usa snake_case. A tradução fica em `db/knex.ts` (`wrapIdentifier` + `postProcessResponse`).
- As cores ficam em `jsonb` (`[{ id, nome, hex, quantidade, fotos: [{ url, public_id }] }]`).
- `disponivel` é uma coluna gerada (`cores @@ '$[*].quantidade > 0'`), com índices parciais para a vitrine.
- `atualizado_em` é gravado pelo repositório (não há trigger). Os timestamps têm precisão de milissegundos.
- No jsonpath, use `@@`, e não `?`, que o Knex trata como parâmetro.

---

## 9. Testes

```bash
docker compose up -d
npm test            # ou npx vitest run
```

- Os testes usam o banco `netto_motos_teste` no mesmo Postgres. Ele é criado e migrado sozinho, e o teste se recusa a rodar num banco cujo nome não termine em `_teste`.
- **Os testes não leem o `.env`.** O ambiente falso fica em `tests/configuracao/ambiente.ts`, e o Gmail e o Cloudinary são simulados. Uma variável nova em `config.ts` precisa entrar também nesse arquivo.
- `tests/unidade`: regras puras (bloqueio, token, promoção, hash do visitante). `tests/integracao`: rotas com `app.inject`, ou seja, login, vitrine, CRUD, segurança e sitemap.

---

## 10. Deploy na Vercel

- Projeto `netto-motos-api`, branch `master`, zero-config para Fastify. Os deploys de outras branches (PRs) são **Preview**.
- **Toda variável obrigatória da seção 2 precisa existir na Vercel** (Settings > Environment Variables), marcada para **Production** e também para **Preview** se você for testar os PRs.
- Uma variável nova ou alterada só vale depois de um **Redeploy**.
- A entrada é `src/server.ts`. A montagem da aplicação fica em `aplicacao.ts`, e o `listen` é chamado sem `await` (como no exemplo da Vercel).
- O `package.json` tem `overrides` de `content-disposition` em `2.0.1`, porque a versão 3 é ESM e quebra o `@fastify/static` no runtime da Vercel. Não remova.
- A pasta `admin/` entra no pacote porque é referenciada com `new URL('../admin', import.meta.url)`.
- O erro real de um deploy aparece em **Runtime Logs**.

---

## 11. Erros comuns

**A API não sobe e o log mostra um erro do Zod (`invalid_type`, `expected string, received undefined`)**
Uma variável obrigatória não chegou. O log mostra o nome dela em `path` (ex.: `[ "WHATSAPP_CABO" ]`). Confira:
1. se ela existe no `.env` (local) ou na Vercel;
2. na Vercel, se está marcada para o ambiente certo (**Preview** para deploy de PR, **Production** para o `master`);
3. se foi feito Redeploy depois de criar ou alterar a variável;
4. se a antiga `WHATSAPP_LOJA` ainda está sendo usada. Ela não existe mais: agora são `WHATSAPP_CABO` e `WHATSAPP_PONTE_DOS_CARVALHOS`.

**Erro do Zod com `invalid_format` ou "Use só dígitos, com 55 e DDD"**
O número tem espaço, traço, `+` ou falta o `55`. O certo é algo como `5581989093979`.

**O WhatsApp diz que o número não existe**
Confira o número em `WHATSAPP_CABO` e `WHATSAPP_PONTE_DOS_CARVALHOS` (API, para o "Negociar") e em `UNIDADES` de `js/config.js` (site, para o menu, o hero e o rodapé). Depois de trocar, faça Redeploy da API e recarregue o site com Ctrl+Shift+R.

**403 "Origem não permitida"**
O site que está chamando a API não está em `ORIGENS_PERMITIDAS`.
