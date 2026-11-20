# Ambiente local de desenvolvimento e testes

Plano aprovado para preparar o desenvolvimento sem conectar serviços remotos nem usar dados financeiros reais. Nenhuma ferramenta foi instalada e nenhum código da aplicação foi criado.

## Versões recomendadas

- Node.js 26.x LTS, na versão de correção mais recente disponível. Em 20/11/2026, a página oficial do Node.js lista as linhas 26, 24 e 22 como LTS; 26 é a LTS mais recente.
- Vite requer Node.js 20.19+ ou 22.12+. React + TypeScript serão iniciados pelo template oficial `react-ts` do Vite.
- Usar npm, incluído com Node.js. As versões exatas das dependências serão fixadas no `package-lock.json` quando a aplicação for criada, em vez de serem presumidas agora.
- Supabase CLI como dependência de desenvolvimento, instalada e fixada no lockfile quando a etapa local do banco for autorizada.
- A pilha local do Supabase requer um runtime de contêiner compatível com Docker. A instalação depende do sistema operacional e não será feita automaticamente.

## Fluxo de preparação da aplicação

No clone local do repositório, após aprovação para iniciar o scaffold:

```sh
npm create vite@latest app -- --template react-ts
cd app
npm install
npm run dev
npm run build
```

O lockfile resultante deve ser versionado para reproduzir as dependências. Não executar estes comandos nesta etapa.

## Ambiente de teste isolado

1. Começar pela interface usando apenas fixtures/dados sintéticos, sem URL, chave ou conexão com Supabase hospedado.
2. Se a etapa local de banco for autorizada, manter Supabase CLI e a configuração em ambiente local. `supabase init` prepara arquivos do projeto e `supabase start` executa os serviços localmente em contêineres; `supabase stop` os interrompe. Não é necessário vincular um projeto hospedado.
3. Usar somente dados fictícios. Reinicializar a base de teste local antes das execuções que dependam de estado limpo; nunca importar dados financeiros pessoais.
4. Manter `.env.local` fora do Git e publicar apenas um exemplo sem valores secretos. Nunca registrar tokens, senhas ou chaves de projetos remotos.
5. Antes de qualquer teste de escrita, verificar que a configuração aponta para o serviço local e não para um projeto remoto.

## Limites desta etapa

- Não instalar dependências, criar contêineres, iniciar serviços, criar migrações nem executar testes agora.
- Não executar `supabase link`, `supabase db push` ou comandos que alcancem projetos remotos.
- Nenhum site, projeto Supabase existente ou dado de produção será alterado.
- A próxima execução será apenas scaffold e testes locais, depois de aprovação explícita para iniciar essa implementação. Qualquer conexão remota exige autorização específica separada.

## Referências oficiais consultadas em 20/11/2026

- Node.js Releases: https://nodejs.org/en/about/previous-releases
- Guia Vite: https://vite.dev/guide/
- Supabase CLI local: https://supabase.com/docs/guides/local-development/cli/getting-started
