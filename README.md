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

## Ambiente local de desenvolvimento e testes
- Desenvolver e testar localmente, com dados fictícios, antes de conectar qualquer serviço externo.
- Não conectar nem alterar o site ou os projetos Supabase existentes nesta etapa.
- Não usar dados financeiros reais nos testes.
- Quando a aplicação for iniciada, manter configurações locais em arquivos não versionados; disponibilizar apenas um exemplo sem valores secretos. Nunca incluir senhas, tokens ou chaves no repositório.
- Usar testes automatizados e fixtures fictícias; limpar e reinicializar os dados de teste entre execuções.
- A futura integração com banco deverá usar um ambiente local ou descartável separado da produção, com migrações versionadas e dados sintéticos. Nenhum projeto remoto será criado ou conectado sem autorização explícita.
- Ainda não há aplicação, dependências instaladas, ambiente Supabase local ou pipeline de CI configurados. Os detalhes de versões e comandos serão definidos junto com a implementação, sem presumir que já estejam funcionando.

## Segurança e limites de autorização
- Operações financeiras do agente exigem prévia e autorização explícita antes de executar.
- Não guardar segredos no repositório nem usar dados financeiros reais em testes.
- A aprovação da especificação funcional e da arquitetura não autoriza alterações em produção, criação de serviços externos ou conexão com o Supabase existente.

## Próxima etapa
Revisar esta documentação e, depois, definir as versões e comandos de configuração local antes de iniciar a implementação. Qualquer serviço externo ou ambiente remoto dependerá de autorização específica.