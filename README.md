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
- Gestão local de obras, capas, gêneros e scans; edição com prévia; backup JSON.

## Configurar o login Supabase
Siga `SUPABASE-CONFIGURAR-ADM.md` na ordem indicada. Preencha `config.js` somente com Project URL e Publishable Key. Não coloque nenhuma chave secreta ou `ADMIN_SETUP_TOKEN` em arquivos do frontend.

## Limitação desta fase
Autenticação e papel de administradora já são verificados pelo Supabase. O catálogo ainda usa localStorage neste navegador; sincronização com todos os visitantes, Storage de capas e políticas RLS serão configurados em uma etapa posterior, antes da publicação.


## Status e novidades
O painel permite marcar obras como **Em andamento**, **Concluída** ou **Hiatus**. Ao salvar uma obra, a data de atualização é renovada e o Index atualiza automaticamente as seções de novidades. O Index lista todas as obras adicionadas e atualizadas, em ordem cronológica.

**Importante:** o catálogo ainda é armazenado no `localStorage` do navegador. As obras não são automaticamente compartilhadas com visitantes ou outros dispositivos; isso exige concluir a migração do catálogo para o Supabase.
