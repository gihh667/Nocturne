# NOCTURNE — catálogo e painel administrativo

## Abrir no Windows
1. Extraia o ZIP inteiro.
2. Abra a pasta `Nocturne` no VS Code.
3. Use Live Server em `index.html` ou execute `ABRIR-NOCTURNE.bat`.
4. O painel está em `admin.html`.

## Páginas
- `index.html`: início com atualizadas/adicionadas e carrossel.
- `biblioteca.html`: catálogo pesquisável e filtros.
- `scans.html`: filtros por scan.
- `concluidas.html`: obras concluídas.
- `detalhes.html`: ficha de cada obra.
- `leitor.html`: estrutura do leitor.
- `admin.html`: login Supabase e painel local de gestão.

## Painel ADM
- Login com Gmail e senha via Supabase Auth.
- Ativação com código secreto via Edge Function `register-admin`, limitada a duas contas administrativas.
- A função permite até duas contas `admin` e bloqueia a terceira ativação.
- Gestão de obras, capas, gêneros e scans sincronizada pelo Supabase; edição com prévia; backup JSON.
- Capítulos e páginas salvos em Supabase Database + Storage.
- Na aba Capítulos, arraste imagens, PDFs, pastas, ZIPs ou CBZs para a área de envio; confira a ordem antes de publicar.

## Configurar o login Supabase
Siga `SUPABASE-CONFIGURAR-ADM.md` na ordem indicada. Preencha `config.js` somente com Project URL e Publishable Key. Não coloque nenhuma chave secreta ou `ADMIN_SETUP_TOKEN` em arquivos do frontend.

## Sincronização do catálogo
O Supabase mantém o catálogo compartilhado (`nocturne_catalog`) e os arquivos de mídia no bucket público `nocturne-media`. O navegador mantém uma cópia local para abrir a interface rapidamente, mas o Supabase é a fonte compartilhada. Execute `supabase/catalogo-compartilhado.sql` no SQL Editor antes de usar a sincronização. Esse script também cria/configura a tabela de capítulos e o bucket de mídia.

Se já existiam obras salvas somente neste navegador, entre como administradora e use o botão **Migrar catálogo deste navegador** no aviso de sincronização do painel. Depois disso, novas alterações serão enviadas automaticamente. O site público lê os mesmos dados do Supabase. Faça backups JSON regularmente.
