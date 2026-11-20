# Finanças pessoais do Magno

Repositório exclusivo para o desenvolvimento do sistema financeiro pessoal.

## Referências e status
- A especificação funcional aprovada é a referência do projeto.
- Este repositório é a fonte oficial do código.
- A aplicação ainda não foi implementada. Nenhum site ou banco Supabase foi conectado ou alterado.

## Arquitetura técnica aprovada
- Aplicação web com React, TypeScript e Vite.
- Supabase como proposta para PostgreSQL e autenticação; alterações no banco serão versionadas como migrações no repositório.
- O agente Mago chamará uma função segura no servidor. Ela deverá apresentar uma prévia e executar operações financeiras somente após autorização explícita.
- GitHub Actions para verificações de código e testes, sem armazenar segredos no repositório.

## Ambiente de desenvolvimento e testes
- Começar com execução local e dados fictícios em ambiente isolado.
- Não conectar nem alterar o site ou o projeto Supabase existentes durante esta etapa.
- Não usar dados financeiros reais nos testes.
- Não incluir senhas, tokens, chaves ou outros segredos no repositório.

## Segurança
- Operações financeiras do agente exigem prévia e autorização explícita antes de executar.
- A aprovação da especificação funcional não autoriza alterações em produção.

## Próxima etapa
Detalhar a configuração local e definir o ambiente isolado de testes antes de implementar ou conectar qualquer serviço.
