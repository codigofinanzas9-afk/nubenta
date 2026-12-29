/* NUBENTA · Supabase Auth + multiempresa
 * Usa company_workspace_data para compartir registros dentro de cada empresa.
 * La Publishable key es pública; nunca colocar secretos ni service_role en el navegador.
 */
(() => {
  const cfg = window.NUBENTA_SUPABASE_CONFIG || {};
  const configured = /^https:\/\//.test(cfg.url || "") && !!cfg.anonKey && !String(cfg.anonKey).includes("PEGAR_");
  if (!configured) {
    window.NUBENTA_AUTH_ENABLED = false;
    return;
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
  let activeCompanyChange = false;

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
    if (submit) {
      submit.disabled = value;
      submit.textContent = value ? "Procesando…" : (mode === "signup" ? "Crear cuenta gratis" : "Iniciar sesión");
    }
  }
  function setMode(next) {
    mode = next;
    clearMessage();
    const signup = mode === "signup";
    if (tabSignup) tabSignup.classList.toggle("active", signup);
    if (tabLogin) tabLogin.classList.toggle("active", !signup);
    if (nameWrap) nameWrap.classList.toggle("hidden", !signup);
    if (companyWrap) companyWrap.classList.toggle("hidden", !signup);
    const name = document.getElementById("authName");
    const company = document.getElementById("authCompany");
    const password = document.getElementById("authPassword");
    if (name) name.required = signup;
    if (company) company.required = signup;
    if (password) password.autocomplete = signup ? "new-password" : "current-password";
    const heading = document.getElementById("authHeading");
    const intro = document.getElementById("authIntro");
    if (heading) heading.textContent = signup ? "Creá tu cuenta" : "Iniciá sesión";
    if (intro) intro.textContent = signup
      ? "Comenzá tus 15 días de acceso completo gratis. Sin tarjeta ni pago inicial."
      : "Ingresá a tu espacio de trabajo de NUBENTA.";
    if (submit) submit.textContent = signup ? "Crear cuenta gratis" : "Iniciar sesión";
  }

  async function loadProfile(user) {
    let result = await sb.from("profiles")
      .select("id,full_name,company_name,default_company_id,trial_started_at,trial_ends_at,subscription_status,subscription_plan")
      .eq("id", user.id).maybeSingle();
    if (!result.data && !result.error) {
      await new Promise(resolve => setTimeout(resolve, 500));
      result = await sb.from("profiles")
        .select("id,full_name,company_name,default_company_id,trial_started_at,trial_ends_at,subscription_status,subscription_plan")
        .eq("id", user.id).maybeSingle();
    }
    if (result.error || !result.data) {
      throw new Error("No se pudo leer el perfil. Verificá la tabla profiles y sus permisos RLS.");
    }
    return result.data;
  }

  async function fetchCompanies(userId) {
    const memberships = await sb.from("company_members")
      .select("company_id,role,status,created_at")
      .eq("user_id", userId)
      .eq("status", "active");
    if (memberships.error) throw new Error("No se pudieron consultar tus empresas: " + memberships.error.message);
    const activeMemberships = memberships.data || [];
    if (!activeMemberships.length) return [];
    const ids = activeMemberships.map(m => m.company_id);
    const companies = await sb.from("companies")
      .select("id,name,legal_name,business_category,business_subcategory,country_code,created_by,created_at")
      .in("id", ids)
      .order("created_at", { ascending: true });
    if (companies.error) throw new Error("No se pudieron recuperar los datos de las empresas: " + companies.error.message);
    const roles = new Map(activeMemberships.map(m => [m.company_id, m.role]));
    return (companies.data || []).map(c => ({ ...c, role: roles.get(c.id) || "viewer" }));
  }

  const companyStorageKey = (userId, companyId, dataKey) => `nubenta_${userId}_${companyId}_${dataKey}`;

  async function migrateLegacyWorkspaceToCompany(userId, companyId) {
    const marker = `nubenta_legacy_migrated_${userId}_${companyId}`;
    if (localStorage.getItem(marker) === "yes") return;

    const legacy = await sb.from("workspace_data").select("data_key,payload").eq("user_id", userId);
    if (legacy.error) throw new Error("No se pudieron revisar tus datos anteriores: " + legacy.error.message);
    const existing = await sb.from("company_workspace_data").select("data_key").eq("company_id", companyId);
    if (existing.error) throw new Error("No se pudo revisar el espacio de la empresa: " + existing.error.message);

    const known = new Set((existing.data || []).map(r => r.data_key));
    const pending = new Map();
    (legacy.data || []).forEach(r => {
      if (r.data_key && !known.has(r.data_key)) pending.set(r.data_key, r.payload);
    });

    // También conserva datos locales que todavía no hubieran llegado a workspace_data.
    const oldPrefix = `nubenta_${userId}_`;
    const companyLocalPrefixes = (window.NUBENTA_COMPANIES || []).map(c => `${oldPrefix}${c.id}_`);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(oldPrefix)) continue;
      if (companyLocalPrefixes.some(prefix => key.startsWith(prefix))) continue;
      const dataKey = key.slice(oldPrefix.length);
      if (!dataKey || known.has(dataKey) || pending.has(dataKey)) continue;
      try { pending.set(dataKey, JSON.parse(localStorage.getItem(key))); } catch { /* ignora datos locales corruptos */ }
    }

    if (pending.size) {
      const rows = Array.from(pending.entries()).map(([data_key, payload]) => ({
        company_id: companyId,
        data_key,
        payload,
        created_by: userId,
        updated_by: userId
      }));
      const inserted = await sb.from("company_workspace_data").insert(rows);
      if (inserted.error) throw new Error("No se pudieron trasladar tus datos anteriores a la empresa: " + inserted.error.message);
    }
    localStorage.setItem(marker, "yes");
  }

  async function loadCompanyWorkspace(userId, companyId) {
    const result = await sb.from("company_workspace_data")
      .select("data_key,payload,updated_at")
      .eq("company_id", companyId);
    if (result.error) throw new Error("No se pudieron cargar los datos de esta empresa: " + result.error.message);
    (result.data || []).forEach(row => {
      localStorage.setItem(companyStorageKey(userId, companyId, row.data_key), JSON.stringify(row.payload));
    });
    window.NUBENTA_MULTI_TENANT_READY = true;
  }

  function renderCompanyControls() {
    const actions = document.querySelector(".top-actions");
    if (!actions || !window.NUBENTA_COMPANIES?.length) return;
    actions.querySelector(".nubenta-company-control")?.remove();

    const wrap = document.createElement("div");
    wrap.className = "nubenta-company-control";
    const select = document.createElement("select");
    select.className = "nubenta-company-select";
    select.id = "nubentaCompanySwitcher";
    select.setAttribute("aria-label", "Empresa activa");
    window.NUBENTA_COMPANIES.forEach(company => {
      const option = document.createElement("option");
      option.value = company.id;
      option.textContent = `${company.name} · ${company.role}`;
      option.selected = company.id === window.NUBENTA_ACTIVE_COMPANY_ID;
      select.appendChild(option);
    });
    select.addEventListener("change", () => switchCompany(select.value));

    const manage = document.createElement("button");
    manage.type = "button";
    manage.className = "btn ghost nubenta-company-manage";
    manage.textContent = "Empresas";
    manage.addEventListener("click", openCompanyManager);
    wrap.append(select, manage);
    actions.prepend(wrap);
  }

  function openCompanyManager() {
    if (typeof window.openModal !== "function") {
      showMessage("No se pudo abrir el administrador de empresas.", true);
      return;
    }
    const rows = (window.NUBENTA_COMPANIES || []).map(c => `
      <div class="nubenta-company-row">
        <div><strong>${escapeHtml(c.name)}</strong><small>${escapeHtml(c.role)} · ${c.id === window.NUBENTA_ACTIVE_COMPANY_ID ? "Activa" : "Disponible"}</small></div>
        ${c.id === window.NUBENTA_ACTIVE_COMPANY_ID ? '<span class="badge">Activa</span>' : `<button class="btn secondary" type="button" data-company-switch="${escapeHtml(c.id)}">Usar empresa</button>`}
      </div>`).join("");
    const body = `
      <div class="nubenta-company-manager">
        <p class="muted small">Cada empresa tiene sus propios datos. Cambiar de empresa no mezcla ni elimina operaciones.</p>
        <div class="nubenta-company-list">${rows || '<p class="muted">No hay empresas disponibles.</p>'}</div>
        <hr class="nubenta-company-divider">
        <h3>Crear otra empresa</h3>
        <form id="nubentaCreateCompanyForm">
          <div class="field"><label for="newCompanyName">Nombre de la empresa</label><input id="newCompanyName" required maxlength="120" placeholder="Ej. Mi segunda empresa"></div>
          <div class="field" style="margin-top:10px"><label for="newCompanyCategory">Rubro</label><select id="newCompanyCategory"><option value="">Seleccionar rubro</option><option>Minorista</option><option>Manufactura</option><option>Agroindustria</option><option>Construcción y proyectos</option><option>Distribuidores y mayoristas</option><option>Droguerías y laboratorios</option><option>Hotelería</option><option>Servicios</option><option>Otros</option></select></div>
          <div class="field" style="margin-top:10px"><label for="newCompanySubcategory">Actividad o especialidad (opcional)</label><input id="newCompanySubcategory" maxlength="120" placeholder="Ej. Ferretería"></div>
          <div class="actions"><button class="btn" id="nubentaCreateCompanyBtn" type="submit">Crear empresa</button></div>
        </form>
        <div id="nubentaCompanyError" class="notice hidden" role="alert"></div>
        <hr class="nubenta-company-divider">
        <h3>Agregar un usuario que ya tenga cuenta NUBENTA</h3>
        <form id="nubentaAddMemberForm">
          <div class="field"><label for="memberEmail">Correo de la cuenta existente</label><input id="memberEmail" type="email" required placeholder="persona@empresa.com"></div>
          <div class="field" style="margin-top:10px"><label for="memberRole">Permiso</label><select id="memberRole"><option value="accountant">Contador</option><option value="operator">Operador</option><option value="viewer">Solo consulta</option><option value="admin">Administrador</option></select></div>
          <div class="actions"><button class="btn secondary" id="nubentaAddMemberBtn" type="submit">Agregar a la empresa activa</button></div>
        </form>
        <p class="muted small">El usuario debe haberse registrado previamente en NUBENTA. Las invitaciones por correo a cuentas nuevas se habilitarán más adelante.</p>
      </div>`;
    window.openModal("Mis empresas", body);
    document.querySelectorAll("[data-company-switch]").forEach(button => {
      button.addEventListener("click", async () => {
        const id = button.getAttribute("data-company-switch");
        document.getElementById("modal")?.classList.remove("open");
        await switchCompany(id);
      });
    });
    document.getElementById("nubentaCreateCompanyForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      const name = document.getElementById("newCompanyName").value.trim();
      const category = document.getElementById("newCompanyCategory").value;
      const subcategory = document.getElementById("newCompanySubcategory").value.trim();
      if (!name) return showMessage("Ingresá el nombre de la empresa.", true);
      const button = document.getElementById("nubentaCreateCompanyBtn");
      button.disabled = true;
      button.textContent = "Creando…";
      try {
        const created = await sb.from("companies").insert({
          name,
          business_category: category || null,
          business_subcategory: subcategory || null,
          country_code: "AR",
          created_by: window.NUBENTA_USER_ID
        }).select("id").single();
        if (created.error) throw created.error;
        const companies = await fetchCompanies(window.NUBENTA_USER_ID);
        const newCompany = companies.find(c => c.id === created.data.id);
        if (!newCompany) throw new Error("La empresa se guardó, pero no apareció tu membresía. Revisá el trigger de propietarios en Supabase.");
        window.NUBENTA_COMPANIES = companies;
        document.getElementById("modal")?.classList.remove("open");
        await switchCompany(newCompany.id);
        if (typeof window.toast === "function") window.toast("Empresa creada y seleccionada.");
      } catch (error) {
        const errorBox = document.getElementById("nubentaCompanyError");
        if (errorBox) { errorBox.textContent = error.message || "No se pudo crear la empresa."; errorBox.classList.remove("hidden"); }
        else if (typeof window.toast === "function") window.toast(error.message || "No se pudo crear la empresa.");
      } finally {
        if (button) { button.disabled = false; button.textContent = "Crear empresa"; }
      }
    });
    document.getElementById("nubentaAddMemberForm")?.addEventListener("submit", async event => {
      event.preventDefault();
      const email = document.getElementById("memberEmail").value.trim();
      const role = document.getElementById("memberRole").value;
      const button = document.getElementById("nubentaAddMemberBtn");
      if (!email || !window.NUBENTA_ACTIVE_COMPANY_ID) return;
      button.disabled = true;
      button.textContent = "Agregando…";
      try {
        const result = await sb.rpc("nubenta_add_existing_member", {
          p_company_id: window.NUBENTA_ACTIVE_COMPANY_ID,
          p_email: email,
          p_role: role
        });
        if (result.error) throw result.error;
        const errorBox = document.getElementById("nubentaCompanyError");
        if (errorBox) { errorBox.textContent = ""; errorBox.classList.add("hidden"); }
        if (typeof window.toast === "function") window.toast("Usuario agregado. Ya puede acceder a esta empresa con su cuenta.");
        document.getElementById("memberEmail").value = "";
      } catch (error) {
        const errorBox = document.getElementById("nubentaCompanyError");
        if (errorBox) { errorBox.textContent = error.message || "No se pudo agregar el usuario."; errorBox.classList.remove("hidden"); }
      } finally {
        if (button) { button.disabled = false; button.textContent = "Agregar a la empresa activa"; }
      }
    });
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  async function switchCompany(companyId) {
    if (activeCompanyChange) return;
    const company = (window.NUBENTA_COMPANIES || []).find(c => c.id === companyId);
    if (!company || !window.NUBENTA_USER_ID) return;
    activeCompanyChange = true;
    try {
      await loadCompanyWorkspace(window.NUBENTA_USER_ID, company.id);
      window.NUBENTA_ACTIVE_COMPANY_ID = company.id;
      window.NUBENTA_ACTIVE_COMPANY = company;
      window.NUBENTA_ACTIVE_COMPANY_ROLE = company.role;
      localStorage.setItem(`nubenta_active_company_${window.NUBENTA_USER_ID}`, company.id);
      const preferred = await sb.rpc("nubenta_set_default_company", { p_company_id: company.id });
      if (!preferred.error && window.NUBENTA_PROFILE) window.NUBENTA_PROFILE.default_company_id = company.id;
      else console.warn("NUBENTA: no se pudo guardar la empresa predeterminada entre dispositivos. Ejecutá 02_default_company_function.sql.", preferred.error?.message);
      renderCompanyControls();
      const companyName = document.getElementById("activeCompanyName");
      if (companyName) companyName.textContent = company.name;
      if (typeof window.renderModule === "function") window.renderModule();
      if (typeof window.toast === "function") window.toast(`Empresa activa: ${company.name}`);
    } catch (error) {
      showMessage(error.message || "No se pudo cambiar de empresa.", true);
      if (typeof window.toast === "function") window.toast(error.message || "Error al cambiar de empresa.");
    } finally {
      activeCompanyChange = false;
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
      trialButton.onclick = () => { if (typeof window.openModule === "function") window.openModule(11); };
    }
    renderCompanyControls();
  }

  async function enterApp(user) {
    try {
      window.NUBENTA_USER_ID = user.id;
      const profile = await loadProfile(user);
      window.NUBENTA_PROFILE = profile;
      const companies = await fetchCompanies(user.id);
      if (!companies.length) {
        throw new Error("Tu cuenta no tiene una empresa activa. Revisá la migración multiempresa y el registro de company_members.");
      }
      window.NUBENTA_COMPANIES = companies;

      const defaultCompany = companies.find(c => c.id === profile.default_company_id) || companies[0];
      // Los datos personales anteriores se copian una sola vez a la empresa predeterminada.
      if (defaultCompany) await migrateLegacyWorkspaceToCompany(user.id, defaultCompany.id);

      const savedId = localStorage.getItem(`nubenta_active_company_${user.id}`);
      const activeCompany = companies.find(c => c.id === savedId) || defaultCompany;
      window.NUBENTA_ACTIVE_COMPANY_ID = activeCompany.id;
      window.NUBENTA_ACTIVE_COMPANY = activeCompany;
      window.NUBENTA_ACTIVE_COMPANY_ROLE = activeCompany.role;
      await loadCompanyWorkspace(user.id, activeCompany.id);

      const activeSubscription = profile.subscription_status === "active";
      const trialEnd = Date.parse(profile.trial_ends_at || "");
      window.NUBENTA_READ_ONLY = !activeSubscription && (!Number.isFinite(trialEnd) || trialEnd <= Date.now());
      document.getElementById("authReadonlyBanner")?.classList.toggle("visible", window.NUBENTA_READ_ONLY);
      gate?.classList.remove("visible");
      app?.classList.remove("auth-locked");
      addUserControls(user);
      if (typeof window.renderMenus === "function") window.renderMenus();
      if (typeof window.refreshTrialStatus === "function") window.refreshTrialStatus();
      if (typeof window.renderModule === "function") window.renderModule();
    } catch (err) {
      window.NUBENTA_USER_ID = null;
      window.NUBENTA_PROFILE = null;
      window.NUBENTA_ACTIVE_COMPANY_ID = null;
      window.NUBENTA_ACTIVE_COMPANY = null;
      window.NUBENTA_ACTIVE_COMPANY_ROLE = null;
      showMessage(err.message || "No se pudo iniciar el espacio de trabajo.", true);
    }
  }

  window.NUBENTA_APPLY_COMPANY_PERMISSIONS = function applyCompanyPermissions() {
    const role = window.NUBENTA_ACTIVE_COMPANY_ROLE || "owner";
    const readOnlyRole = role === "viewer";
    const readonlyTrial = !!window.NUBENTA_READ_ONLY;
    if (!readOnlyRole && !readonlyTrial) return;
    const allowedExports = new Set(["exportJournal","exportProduction","exportPurchases","exportSales","exportStock","exportWarehouseMoves","hrExportEmployees","hrExportLeaves","hrExportNovelties","hrExportPayroll","hrExportReport","iibbExport","dashboardPlansButton","dashboardTrialButton"]);
    document.querySelectorAll("#content input, #content select, #content textarea").forEach(el => {
      if (el.closest(".plan-controls")) return;
      el.disabled = true;
    });
    document.querySelectorAll("#content button").forEach(button => {
      if (allowedExports.has(button.id) || button.hasAttribute("data-checkout")) return;
      button.disabled = true;
      button.title = readOnlyRole ? "Tu rol tiene permiso de solo consulta." : "Tu período de prueba finalizó. Elegí un plan para continuar operando.";
    });
    const message = document.createElement("div");
    message.className = "notice";
    message.textContent = readOnlyRole ? "Tenés acceso de consulta en esta empresa. Un propietario o administrador puede modificar tus permisos." : "Tu período de prueba terminó. Podés consultar y exportar; para registrar nuevas operaciones, elegí un plan.";
    document.getElementById("content")?.prepend(message);
  };

  tabSignup?.addEventListener("click", () => setMode("signup"));
  tabLogin?.addEventListener("click", () => setMode("login"));

  form?.addEventListener("submit", async event => {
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

  document.getElementById("authGoogle")?.addEventListener("click", async () => {
    clearMessage();
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.href.split("#")[0] }
    });
    if (error) showMessage("No se pudo iniciar con Google. Primero habilitá Google en Supabase Auth: " + error.message, true);
  });

  document.getElementById("authForgot")?.addEventListener("click", async () => {
    clearMessage();
    const email = document.getElementById("authEmail").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showMessage("Ingresá tu correo en el campo de arriba para enviarte el enlace de recuperación.", true);
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.href.split("#")[0] });
    if (error) showMessage(error.message, true);
    else showMessage("Te enviamos un enlace de recuperación si el correo corresponde a una cuenta.");
  });

  sb.auth.onAuthStateChange(async (event) => {
    if (event === "SIGNED_OUT") {
      window.NUBENTA_USER_ID = null;
      window.NUBENTA_PROFILE = null;
      window.NUBENTA_ACTIVE_COMPANY_ID = null;
      window.NUBENTA_ACTIVE_COMPANY = null;
      window.NUBENTA_ACTIVE_COMPANY_ROLE = null;
      window.NUBENTA_COMPANIES = [];
      window.NUBENTA_MULTI_TENANT_READY = false;
      window.NUBENTA_READ_ONLY = false;
      app?.classList.add("auth-locked");
      gate?.classList.add("visible");
      document.querySelector(".auth-user-pill")?.remove();
      document.querySelector(".nubenta-company-control")?.remove();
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
