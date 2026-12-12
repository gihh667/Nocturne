# Nocturne — configurar login administrativo com Supabase

Este pacote usa Supabase Auth para o login e uma Edge Function para permitir **a ativação de até duas contas administradoras**. O catálogo (obras, capas, gêneros e scans) é sincronizado pelo Supabase; o navegador mantém apenas uma cópia local para acelerar a interface.

## 1. Configurar o Project URL e a Publishable Key

1. No Dashboard do projeto `nocturne`, abra **Project Settings → API Keys**.
2. Copie o **Project URL** do projeto e a **Publishable key** (começa com `sb_publishable_`).
3. Abra `Nocturne/config.js` e cole o valor da Publishable Key no campo `publishableKey`.
4. O Project URL já está preenchido com o endereço do projeto mostrado durante a configuração. Se o endereço do seu projeto for diferente, atualize `supabaseUrl`.

A Publishable Key pode ficar no navegador. **Nunca** cole `sb_secret`, `service_role`, senha do banco ou `ADMIN_SETUP_TOKEN` em `config.js`.

## 2. Criar a Edge Function `register-admin`

1. No Dashboard, abra **Edge Functions**.
2. Escolha **Deploy a new function → Via Editor**.
3. Nomeie a função exatamente `register-admin`.
4. Abra `Nocturne/supabase/functions/register-admin/index.ts`, copie todo o conteúdo e cole no editor do Supabase.
5. Faça o deploy da função.

O arquivo `supabase/config.toml` já registra `verify_jwt = false` para essa função. Ela não exige uma sessão prévia porque é justamente o fluxo de primeiro acesso; a autorização é feita pelo token secreto.

## 3. Criar o código de ativação inicial

1. No Supabase, abra **Edge Function Secrets** (a área de secrets das funções).
2. Crie um secret com o nome exato `ADMIN_SETUP_TOKEN`.
3. Como valor, gere uma sequência aleatória forte com pelo menos 32 caracteres. Guarde-a num gerenciador de senhas ou local seguro.
4. Salve o secret.

Esse código é diferente da Publishable Key, da Secret API Key e da senha do banco. Não o envie em mensagens nem o coloque em arquivos do site.

A função usa as variáveis internas do Supabase `SUPABASE_URL` e `SUPABASE_SECRET_KEYS` no lado do servidor. Não crie cópias dessas variáveis e não exponha a chave secreta no navegador.

## 4. Criar as duas contas administradoras

1. Abra o Nocturne pelo Live Server.
2. Acesse `admin.html` e clique em **Ativação inicial**.
3. Informe nome, Gmail, senha com pelo menos 10 caracteres, confirmação e o `ADMIN_SETUP_TOKEN` que você salvou nos Edge Function Secrets.
4. Depois da mensagem de sucesso, use **Entrar** com seu Gmail e senha. Para criar o segundo acesso, abra novamente **Ativar acesso** e repita com o segundo Gmail e uma senha diferente, usando o mesmo código.

A função verifica no servidor quantas contas têm `app_metadata.role = admin`. Ela permite a criação sequencial de até duas contas, cada uma com Gmail e senha próprios, e recusa a terceira. O login verifica esse papel antes de mostrar o painel. Faça os dois cadastros um de cada vez. Depois que as duas contas forem criadas, remova `ADMIN_SETUP_TOKEN` de Edge Function Secrets (ou deixe-o sem valor) para encerrar a janela de ativação.

## 5. Desativar cadastro público no Auth

No Supabase Dashboard, abra **Authentication → Settings / Sign In / User Signups** (o rótulo pode variar conforme a versão do Dashboard) e desative **Allow new users to sign up**. A conta inicial ainda é criada pela Edge Function usando o cliente administrativo do servidor; visitantes não precisam de cadastro para ler o catálogo.

## 6. Testar

- Project URL + Publishable Key configurados em `config.js`.
- Edge Function `register-admin` publicada.
- Secret `ADMIN_SETUP_TOKEN` criado.
- Ativação inicial realizada com sucesso.
- Depois, a aba de ativação fica oculta neste navegador e a função recusa novos administradores também em outros navegadores.
- Faça logout e teste o login novamente.

## 7. Conectar o catálogo compartilhado (obras, capas, gêneros e scans)

1. No Supabase, abra **SQL Editor → New query**.
2. Abra o arquivo `supabase/catalogo-compartilhado.sql`, copie todo o conteúdo e execute com **Run**. Execute esse script uma única vez. Não é necessário executar também `supabase/capitulos.sql`, que é uma versão anterior: o script atual já cria/configura a tabela `chapters` e o bucket `nocturne-media`.
3. O script cria as tabelas `nocturne_catalog` e `chapters`, libera leitura pública do catálogo e dos capítulos, restringe gravações a contas com `app_metadata.role = admin`, prepara o bucket `nocturne-media` e habilita Realtime para o catálogo.
4. Atualize o projeto no VS Code usando os arquivos deste pacote. O `config.js` deve continuar contendo somente Project URL e Publishable Key.
5. Entre no `admin.html`. O aviso no rodapé informa o estado da conexão. Se já havia obras salvas neste navegador, use **Migrar catálogo deste navegador** uma vez. Aguarde a mensagem de sucesso.
6. Depois da migração, os novos cadastros/edições são sincronizados automaticamente. A outra administradora e as páginas públicas usam os mesmos dados.

As capas e logos antigos em formato local são enviados ao bucket durante a migração. As novas capas e os scans também ficam no Storage. O bucket é público para que o site possa exibir imagens e páginas sem login; as políticas RLS restringem o envio e a remoção às contas administradoras.

## 8. Testar a sincronização

- Entre no painel e confirme que o aviso informa que o catálogo foi sincronizado.
- Cadastre uma obra de teste e aguarde a mensagem de sincronização.
- Abra o site público em outra aba e atualize: a obra deve aparecer.
- Entre com o segundo administrador em outro navegador/dispositivo: o mesmo catálogo deve aparecer. Mudanças em tempo real dependem de Realtime; ao voltar à aba, o Nocturne também atualiza os dados.
- Na aba **Capítulos**, arraste arquivos de imagem, PDFs, uma pasta ou um ZIP para a área tracejada. O Nocturne mostra a prévia e organiza os nomes em ordem natural (por exemplo, 001, 002, 010). Clique em **Publicar capítulo** para enviar as páginas ao Storage e registrar o capítulo no banco.

Se o catálogo antigo ainda estiver no navegador e a tabela na nuvem já tiver dados, a versão da nuvem é tratada como a versão compartilhada oficial. Exporte um backup antes de qualquer migração quando houver dados importantes em mais de um navegador.
