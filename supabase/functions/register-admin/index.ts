import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, message: "Método não permitido." }, 405);

  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = String(body.name || "").trim().slice(0, 70);
    const code = String(body.setupCode || "").trim();

    // Este token é um segredo que você cria em Edge Function Secrets.
    // Ele não é a Publishable Key nem a Secret API Key do projeto.
    const setupToken = (Deno.env.get("ADMIN_SETUP_TOKEN") || "").trim();
    const projectUrl = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS") || "{}";
    const secretKeys = JSON.parse(secretKeysRaw);
    // Compatibility fallback for projects that still expose the legacy env name.
    const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const MAX_ADMIN_ACCOUNTS = 2;

    if (!setupToken || !projectUrl || !serviceKey) {
      return json({ ok: false, message: "Ativação inicial ainda não configurada. Confira os Edge Function Secrets do Supabase." }, 503);
    }
    if (code.length < 20 || code !== setupToken) {
      return json({ ok: false, message: "Código de ativação inválido. Confira o valor salvo em ADMIN_SETUP_TOKEN." }, 403);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || name.length < 2) {
      return json({ ok: false, message: "Confira nome, e-mail e senha (mínimo de 10 caracteres)." }, 400);
    }

    const admin = createClient(projectUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Permite no máximo duas contas administrativas. As ativações devem ser feitas
    // uma por vez. Depois da segunda conta, nenhuma outra será criada por esta função.
    let page = 1;
    let adminCount = 0;
    while (page <= 10) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      adminCount += (data.users || []).filter((user) => user.app_metadata?.role === "admin").length;
      if (data.users.length < 1000 || adminCount >= MAX_ADMIN_ACCOUNTS) break;
      page++;
    }

    if (adminCount >= MAX_ADMIN_ACCOUNTS) {
      return json({ ok: false, message: "Os dois acessos administrativos já foram criados. A ativação está encerrada; entre com seu Gmail e sua senha." }, 409);
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
      app_metadata: { role: "admin" },
    });
    if (error) throw error;

    const totalAdmins = adminCount + 1;
    return json({
      ok: true,
      message: totalAdmins < MAX_ADMIN_ACCOUNTS
        ? `Acesso ${totalAdmins} de ${MAX_ADMIN_ACCOUNTS} criado. Você ainda pode cadastrar o segundo acesso.`
        : `Acesso ${totalAdmins} de ${MAX_ADMIN_ACCOUNTS} criado. Os dois acessos estão completos e novas ativações foram bloqueadas.`,
      userId: data.user.id,
      adminCount: totalAdmins,
      maxAdmins: MAX_ADMIN_ACCOUNTS,
    });
  } catch (error) {
    console.error("nocturne register-admin:", error);
    return json({ ok: false, message: error instanceof Error ? error.message : "Não foi possível criar o acesso." }, 400);
  }
});
