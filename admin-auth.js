(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const gate = $('#adminAuthGate');
  const dashboard = $('#adminDashboard');
  const loginPanel = $('#authLoginPanel');
  const setupPanel = $('#authSetupPanel');
  const loginForm = $('#adminLoginForm');
  const setupForm = $('#adminSetupForm');
  const loginMessage = $('#adminLoginMessage');
  const setupMessage = $('#adminSetupMessage');
  const logoutButton = $('#adminLogoutButton');
  const signedEmail = $('#adminSignedEmail');
  const tabLogin = $('#authTabLogin');
  const tabSetup = $('#authTabSetup');
  const config = window.NOCTURNE_CONFIG || {};
  const supabaseUrl = String(config.supabaseUrl || '').trim().replace(/\/$/, '');
  const publishableKey = String(config.publishableKey || '').trim();
  let supabase = null;
  let resolveAuthReady;
  const authReady = new Promise(resolve => { resolveAuthReady = resolve; });
  window.NocturneAuth = { client: () => supabase, ready: authReady };

  if (!gate || !dashboard || !loginForm || !setupForm) return;

  const setMessage = (node, message = '', kind = 'info') => {
    if (!node) return;
    node.textContent = message;
    node.dataset.kind = kind;
  };
  const showTab = (tab) => {
    const setup = tab === 'setup';
    loginPanel.hidden = setup;
    setupPanel.hidden = !setup;
    tabLogin?.classList.toggle('is-active', !setup);
    tabSetup?.classList.toggle('is-active', setup);
    tabLogin?.setAttribute('aria-selected', String(!setup));
    tabSetup?.setAttribute('aria-selected', String(setup));
    (setup ? setupForm : loginForm).querySelector('input')?.focus();
  };
  const showGate = (tab = 'login', message = '', kind = 'info') => {
    gate.hidden = false;
    dashboard.hidden = true;
    logoutButton.hidden = true;
    if (signedEmail) signedEmail.hidden = true;
    if (tabSetup) tabSetup.hidden = false;
    showTab(tab);
    if (message) setMessage(tab === 'setup' ? setupMessage : loginMessage, message, kind);
    document.body.classList.remove('admin-unlocked');
  };
  const showDashboard = (user) => {
    gate.hidden = true;
    dashboard.hidden = false;
    logoutButton.hidden = false;
    if (signedEmail) {
      signedEmail.textContent = user.email || 'Administradora';
      signedEmail.hidden = false;
    }
    document.body.classList.add('admin-unlocked');
  };
  const setBusy = (button, busy, label, normal) => {
    if (!button) return;
    button.disabled = busy;
    button.textContent = busy ? label : normal;
  };
  const requireConfig = () => {
    if (!supabaseUrl || !publishableKey || publishableKey.includes('COLE_SUA_')) {
      throw new Error('Falta configurar o Project URL e a Publishable Key no arquivo config.js. Não use a Secret Key.');
    }
    if (!supabase) throw new Error('Não foi possível carregar o Supabase. Verifique sua conexão com a internet e recarregue a página.');
  };
  const adminUserFromSession = async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    const user = data?.user;
    if (!user || user.app_metadata?.role !== 'admin') {
      await supabase.auth.signOut();
      throw new Error('Esta conta não tem permissão de administradora do Nocturne.');
    }
    return user;
  };

  async function initialize() {
    // O formulário fica disponível até duas ativações; o limite é validado no servidor.
    if (tabSetup) tabSetup.hidden = false;

    try {
      if (!supabaseUrl || !publishableKey || publishableKey.includes('COLE_SUA_')) {
        resolveAuthReady(null);
        showGate('login', 'Configure o Project URL e a Publishable Key em config.js para ativar o login pelo Supabase.', 'error');
        return;
      }
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      supabase = createClient(supabaseUrl, publishableKey, {
        auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
      });
      resolveAuthReady(supabase);
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (session) {
        try {
          const user = await adminUserFromSession();
          showDashboard(user);
          return;
        } catch (authError) {
          showGate('login', authError.message || 'Entre com a conta administradora.', 'error');
          return;
        }
      }
      showGate('login');
    } catch (error) {
      resolveAuthReady(null);
      showGate('login', error.message || 'Não foi possível iniciar a autenticação.', 'error');
    }
  }

  setupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(setupMessage, '');
    const button = $('#adminSetupSubmit');
    try {
      requireConfig();
      const form = new FormData(setupForm);
      const name = String(form.get('name') || '').trim();
      const email = String(form.get('email') || '').trim().toLowerCase();
      const password = String(form.get('password') || '');
      const confirmation = String(form.get('confirmPassword') || '');
      const setupCode = String(form.get('setupCode') || '').trim();
      if (name.length < 2) throw new Error('Digite seu nome.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Digite um Gmail/e-mail válido.');
      if (password.length < 10) throw new Error('Use uma senha com pelo menos 10 caracteres.');
      if (password !== confirmation) throw new Error('As senhas não coincidem.');
      if (setupCode.length < 20) throw new Error('O código de ativação deve ter pelo menos 20 caracteres.');

      setBusy(button, true, 'Criando acesso...', 'Criar acesso administrativo');
      const response = await fetch(`${supabaseUrl}/functions/v1/register-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: publishableKey },
        body: JSON.stringify({ name, email, password, setupCode })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) throw new Error(result.message || `Não foi possível criar o acesso (HTTP ${response.status}).`);

      setupForm.reset();
      $('#adminLoginEmail').value = email;
      const countMessage = result.adminCount === 1
        ? 'Primeiro acesso criado! Você ainda pode cadastrar o segundo acesso usando o mesmo código. Entre com seu Gmail e senha.'
        : 'Segundo acesso criado! O limite de duas contas foi atingido. Entre com seu Gmail e senha.';
      showGate('login', countMessage, 'success');
    } catch (error) {
      setMessage(setupMessage, error.message || 'Falha ao criar a conta administradora.', 'error');
    } finally {
      setBusy(button, false, '', 'Criar acesso administrativo');
    }
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(loginMessage, '');
    const button = $('#adminLoginSubmit');
    try {
      requireConfig();
      const form = new FormData(loginForm);
      const email = String(form.get('email') || '').trim().toLowerCase();
      const password = String(form.get('password') || '');
      setBusy(button, true, 'Verificando...', 'Entrar no painel');
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const user = await adminUserFromSession();
      loginForm.reset();
      showDashboard(user);
    } catch (error) {
      setMessage(loginMessage, error.message || 'E-mail ou senha incorretos.', 'error');
    } finally {
      setBusy(button, false, '', 'Entrar no painel');
    }
  });

  tabLogin?.addEventListener('click', () => showTab('login'));
  tabSetup?.addEventListener('click', () => {
    showTab('setup');
  });
  logoutButton?.addEventListener('click', async () => {
    try {
      if (supabase) await supabase.auth.signOut();
    } finally {
      loginForm.reset();
      showGate('login', 'Você saiu do painel.');
    }
  });

  document.querySelectorAll('[data-auth-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.authPasswordToggle);
      if (!input) return;
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      button.textContent = visible ? 'Ocultar' : 'Mostrar';
      button.setAttribute('aria-pressed', String(visible));
      button.setAttribute('aria-label', visible ? 'Ocultar campo' : 'Mostrar campo');
    });
  });

  initialize();
})();
