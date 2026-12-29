/* NUBENTA · Autenticación Supabase (se activa al completar supabase-config.js) */
(() => {
  const cfg = window.NUBENTA_SUPABASE_CONFIG || {};
  const configured = /^https:\/\//.test(cfg.url || "") && !!cfg.anonKey && !String(cfg.anonKey).includes("PEGAR_");
  if (!configured) {
    window.NUBENTA_AUTH_ENABLED = false;
    return; // La carpeta sigue abriendo como demo mientras no haya proyecto conectado.
  }

  window.NUBENTA_AUTH_ENABLED = true;
  const app = document.getElementById("nubentaApp");
  const gate = document.getElementById("authGate");
  const form = document.getElementById("authForm");
  const message = document.getElementById("authMessage");
  const nameWrap = document.getElementById("authNameWrap");
  const companyWrap = document.getElementById("authCompanyWrap");
  const submit = document.getElementById("authSubmit");
  const tabSignup = document.getElementById("authTabSignup");
  const tabLogin = document.getElementById("authTabLogin");

  app?.classList.add("auth-locked");
  gate?.classList.add("visible");
  if (!window.supabase?.createClient) {
    showMessage("No se pudo cargar el servicio de autenticación. Revisá tu conexión a Internet.", true);
    return;
  }

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.NUBENTA_SB = sb;
  let mode = "signup";
  let busy = false;

  function showMessage(text, error = false) {
    if (!message) return;
    message.textContent = text;
    message.classList.add("visible");
    message.classList.toggle("auth-error", !!error);
  }
  function clearMessage() {
    message?.classList.remove("visible", "auth-error");
    if (message) message.textContent = "";
  }
  function setBusy(value) {
    busy = value;
    submit.disabled = value;
    submit.textContent = value ? "Procesando…" : (mode === "signup" ? "Crear cuenta gratis" : "Iniciar sesión");
  }
  function setMode(next) {
    mode = next;
    clearMessage();
    const signup = mode === "signup";
    tabSignup.classList.toggle("active", signup);
    tabLogin.classList.toggle("active", !signup);
    nameWrap.classList.toggle("hidden", !signup);
    companyWrap.classList.toggle("hidden", !signup);
    document.getElementById("authName").required = signup;
    document.getElementById("authCompany").required = signup;
    document.getElementById("authPassword").autocomplete = signup ? "new-password" : "current-password";
    document.getElementById("authHeading").textContent = signup ? "Creá tu cuenta" : "Iniciá sesión";
    document.getElementById("authIntro").textContent = signup
      ? "Comenzá tus 15 días de acceso completo gratis. Sin tarjeta ni pago inicial."
      : "Ingresá a tu espacio de trabajo de NUBENTA.";
    submit.textContent = signup ? "Crear cuenta gratis" : "Iniciar sesión";
  }
  async function loadProfile(user) {
    let result = await sb.from("profiles")
      .select("id,full_name,company_name,trial_started_at,trial_ends_at,subscription_status,subscription_plan")
      .eq("id", user.id).maybeSingle();
    if (!result.data && !result.error) {
      await new Promise(resolve => setTimeout(resolve, 500));
      result = await sb.from("profiles")
        .select("id,full_name,company_name,trial_started_at,trial_ends_at,subscription_status,subscription_plan")
        .eq("id", user.id).maybeSingle();
    }
    if (result.error || !result.data) throw new Error("No se pudo leer el perfil de la cuenta. Verificá que hayas ejecutado el SQL de configuración.");
    return result.data;
  }
  async function loadWorkspace(userId) {
    const { data, error } = await sb.from("workspace_data")
      .select("data_key,payload").eq("user_id", userId);
    if (error) throw new Error("No se pudieron recuperar los datos de tu espacio de trabajo: " + error.message);
    for (const row of data || []) {
      localStorage.setItem(`nubenta_${userId}_${row.data_key}`, JSON.stringify(row.payload));
    }
  }
  function addUserControls(user) {
    const actions = document.querySelector(".top-actions");
    if (!actions) return;
    actions.querySelector(".auth-user-pill")?.remove();
    actions.querySelector("#authSignOut")?.remove();
    const pill = document.createElement("div");
    pill.className = "auth-user-pill";
    pill.innerHTML = '<span aria-hidden="true">●</span><span class="auth-user-email"></span>';
    pill.querySelector(".auth-user-email").textContent = user.email || "Cuenta NUBENTA";
    const signout = document.createElement("button");
    signout.className = "btn ghost";
    signout.id = "authSignOut";
    signout.type = "button";
    signout.textContent = "Salir";
    signout.addEventListener("click", async () => {
      signout.disabled = true;
      const { error } = await sb.auth.signOut();
      if (error) showMessage("No se pudo cerrar sesión: " + error.message, true);
      signout.disabled = false;
    });
    actions.prepend(pill);
    actions.append(signout);
    const trialButton = document.getElementById("trialBtn");
    if (trialButton) {
      trialButton.textContent = "Ver planes";
      trialButton.onclick = () => { if (typeof openModule === "function") openModule(11); };
    }
  }
  async function enterApp(user) {
    try {
      window.NUBENTA_USER_ID = user.id;
      const profile = await loadProfile(user);
      window.NUBENTA_PROFILE = profile;
      await loadWorkspace(user.id);
      const activeSubscription = profile.subscription_status === "active";
      const trialEnd = Date.parse(profile.trial_ends_at || "");
      window.NUBENTA_READ_ONLY = !activeSubscription && (!Number.isFinite(trialEnd) || trialEnd <= Date.now());
      document.getElementById("authReadonlyBanner")?.classList.toggle("visible", window.NUBENTA_READ_ONLY);
      gate.classList.remove("visible");
      app.classList.remove("auth-locked");
      addUserControls(user);
      if (typeof renderMenus === "function") renderMenus();
      if (typeof refreshTrialStatus === "function") refreshTrialStatus();
      if (typeof renderModule === "function") renderModule();
    } catch (err) {
      window.NUBENTA_USER_ID = null;
      window.NUBENTA_PROFILE = null;
      showMessage(err.message || "No se pudo iniciar el espacio de trabajo.", true);
    }
  }

  tabSignup.addEventListener("click", () => setMode("signup"));
  tabLogin.addEventListener("click", () => setMode("login"));

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    clearMessage();
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage("Ingresá un correo válido.", true);
    if (password.length < 8) return showMessage("La contraseña debe tener al menos 8 caracteres.", true);
    setBusy(true);
    try {
      if (mode === "signup") {
        const fullName = document.getElementById("authName").value.trim();
        const companyName = document.getElementById("authCompany").value.trim();
        if (!fullName || !companyName) throw new Error("Completá tu nombre y el nombre de tu empresa.");
        const { data, error } = await sb.auth.signUp({
          email, password,
          options: {
            data: { full_name: fullName, company_name: companyName },
            emailRedirectTo: window.location.href.split("#")[0]
          }
        });
        if (error) throw error;
        if (data.session && data.user) {
          await enterApp(data.user);
        } else {
          showMessage("¡Cuenta creada! Revisá tu correo y confirmá la dirección para entrar. Tus 15 días comienzan al crear la cuenta.");
        }
      } else {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) await enterApp(data.user);
      }
    } catch (err) {
      showMessage(err.message || "No se pudo completar la operación.", true);
    } finally {
      setBusy(false);
    }
  });

  document.getElementById("authGoogle").addEventListener("click", async () => {
    clearMessage();
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.href.split("#")[0] }
    });
    if (error) showMessage("No se pudo iniciar con Google. Primero habilitá Google en Supabase Auth: " + error.message, true);
  });

  document.getElementById("authForgot").addEventListener("click", async () => {
    clearMessage();
    const email = document.getElementById("authEmail").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage("Ingresá tu correo en el campo de arriba para enviarte el enlace de recuperación.", true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split("#")[0] });
    if (error) showMessage(error.message, true);
    else showMessage("Te enviamos un enlace de recuperación si el correo corresponde a una cuenta.");
  });

  sb.auth.onAuthStateChange(async (event, session) => {
    if (event === "SIGNED_OUT") {
      window.NUBENTA_USER_ID = null;
      window.NUBENTA_PROFILE = null;
      window.NUBENTA_READ_ONLY = false;
      app.classList.add("auth-locked");
      gate.classList.add("visible");
      document.querySelector(".auth-user-pill")?.remove();
      document.getElementById("authSignOut")?.remove();
      document.getElementById("authReadonlyBanner")?.classList.remove("visible");
      setMode("login");
    }
  });

  (async () => {
    const { data, error } = await sb.auth.getSession();
    if (error) showMessage("No se pudo comprobar la sesión: " + error.message, true);
    else if (data.session?.user) await enterApp(data.session.user);
    else setMode("signup");
  })();
})();
