# Ambiente local de desenvolvimento e testes

Proposta de configuração para começar o desenvolvimento sem conectar serviços remotos nem usar dados financeiros reais. Nenhuma ferramenta foi instalada e nenhum código de aplicação foi criado.

## Versões recomendadas

- Node.js 24.x LTS, mantendo a versão de correção mais recente dessa linha. O Vite atual exige Node.js 20.19+ ou 22.12+; a linha 24.x atende ao requisito e tem suporte LTS no momento desta proposta.
- npm fornecido com a instalação do Node.js.
- React + TypeScript com o template `react-ts` do Vite. O `package-lock.json` deverá registrar as versões exatas de dependências instaladas; evitar fixar números de versão manualmente antes de gerar e testar a aplicação.
- Supabase CLI como dependência de desenvolvimento do projeto, com a versão exata registrada no `package-lock.json`.
- Um runtime de contêiner compatível com a API do Docker é pré-requisito para executar a pilha local do Supabase. A instalação do runtime depende do sistema operacional e não será feita automaticamente.

## Preparação inicial

1. Instalar Node.js 24.x LTS por um método recomendado em nodejs.org e confirmar `node --version` e `npm --version`.
2. Instalar e iniciar um runtime de contêiner compatível com Docker, se for necessário usar o Supabase local.
3. No clone local do repositório, criar a aplicação em uma pasta própria:

```sh
mkdir app
cd app
npm create vite@latest . -- --template react-ts
npm install
npm run dev
```

4. Conferir a compilação inicial:

```sh
npm run build
```

## Supabase local, somente quando aprovado para essa etapa

A CLI pode ser instalada como dependência de desenvolvimento e inicializada localmente:

```sh
npm install --save-dev supabase
npx supabase init
npx supabase start
```

Para parar os serviços locais:

```sh
npx supabase stop
```

`supabase init` cria arquivos de configuração locais; `supabase start` executa a pilha local em contêineres. Não é necessário autenticar ou vincular um projeto hospedado para esse fluxo local.

## Limites de segurança

- Não executar `supabase link`, `supabase db push` nem qualquer comando que alcance projeto remoto nesta etapa.
- Usar somente dados sintéticos e manter os dados locais separados da produção.
- Não versionar `.env.local`, senhas, tokens, chaves ou credenciais. Se variáveis locais forem necessárias, manter o arquivo ignorado pelo Git e publicar apenas um exemplo sem valores.
- Não instalar dependências, criar contêineres ou iniciar serviços até que a configuração seja aprovada e a execução local seja solicitada.
- Versões de pacotes serão fixadas pelo lockfile gerado na implementação e revistas no primeiro teste reproduzível.

## Referências oficiais consultadas em 20/11/2026

- Node.js: https://nodejs.org/en/about/previous-releases
- Vite: https://vite.dev/guide/
- Supabase CLI e desenvolvimento local: https://supabase.com/docs/guides/local-development/cli/getting-started?platform=linux
