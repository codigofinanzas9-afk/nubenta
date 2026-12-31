/*
 * NUBENTA · Acceso, espacio multiempresa y persistencia de facturas
 * Requiere Supabase JS v2 y supabase-config.js cargados antes de este archivo.
 * No contiene claves secretas: usa exclusivamente la clave pública publishable/anon.
 */
(function () {
  "use strict";

  var $ = function (selector) { return document.querySelector(selector); };
  var authGate = $("#authGate");
  var app = $("#nubentaApp");
  var authForm = $("#authForm");
  var authMessage = $("#authMessage");
  var authMode = "signup";
  var authBusy = false;
  var bootingUserId = null;
  var authSubscription = null;
  var recoveryForm = null;
  var recoveryMode = false;
  var recoverySession = null;
  var activeMemberships = [];
  var activeCompanies = [];
  var connectionPill = null;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char];
    });
  }

  function showMessage(message, kind) {
    if (!authMessage) return;
    authMessage.textContent = message;
    authMessage.classList.add("visible");
    authMessage.classList.toggle("auth-error", kind === "error");
  }

  function authRedirectUrl() {
    var url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.origin + url.pathname;
  }

  function authEmailRedirectUrl() {
    return new URL("./auth-confirm.html", window.location.href).toString();
  }

  function ensurePasswordRecoveryForm() {
    if (recoveryForm) return recoveryForm;
    var card = authGate && authGate.querySelector(".auth-card");
    if (!card) throw new Error("No se encontró el panel de acceso para recuperar la contraseña.");

    recoveryForm = document.createElement("form");
    recoveryForm.id = "authRecoveryForm";
    recoveryForm.className = "auth-form auth-recovery-form";
    recoveryForm.hidden = true;
    recoveryForm.innerHTML =
      '<div><label for="authNewPassword">Nueva contraseña</label><input id="authNewPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Mínimo 8 caracteres"></div>' +
      '<div><label for="authConfirmPassword">Repetir nueva contraseña</label><input id="authConfirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="Volvé a escribirla"></div>' +
      '<div class="auth-actions"><button class="btn" id="authRecoverySubmit" type="submit">Guardar nueva contraseña</button></div>';

    card.insertBefore(recoveryForm, authMessage || null);
    recoveryForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (authBusy) return;
      var password = $("#authNewPassword") && $("#authNewPassword").value || "";
      var confirmPassword = $("#authConfirmPassword") && $("#authConfirmPassword").value || "";
      if (password.length < 8) {
        showMessage("La nueva contraseña debe tener al menos 8 caracteres.", "error");
        return;
      }
      if (password !== confirmPassword) {
        showMessage("Las contraseñas no coinciden. Revisá ambas y volvé a intentar.", "error");
        return;
      }
      if (!window.NUBENTA_SB || !window.NUBENTA_SB.auth) {
        showMessage("La conexión segura no está disponible. Recargá la página y volvé a abrir el enlace.", "error");
        return;
      }

      authBusy = true;
      var submit = $("#authRecoverySubmit");
      if (submit) {
        submit.disabled = true;
        submit.textContent = "Actualizando…";
      }
      try {
        var updated = await window.NUBENTA_SB.auth.updateUser({ password: password });
        if (updated.error) throw updated.error;

        recoveryMode = false;
        recoverySession = null;
        try { window.localStorage.removeItem("nubenta_auth_recovery_pending_v1"); } catch (storageError) {}
        recoveryForm.hidden = true;
        if (authForm) authForm.style.display = "";
        var tabs = authGate.querySelector(".auth-tabs");
        if (tabs) tabs.style.display = "";
        setAuthMode("login");
        showMessage("Tu contraseña se actualizó correctamente. Ya podés ingresar a NUBENTA.", "success");

        var sessionResult = await window.NUBENTA_SB.auth.getSession();
        if (sessionResult.error) throw sessionResult.error;
        var session = sessionResult.data && sessionResult.data.session;
        if (session) await handleSession(session);
      } catch (error) {
        showMessage(error.message || "No se pudo actualizar la contraseña. Volvé a abrir el enlace de recuperación.", "error");
      } finally {
        authBusy = false;
        if (submit) {
          submit.disabled = false;
          submit.textContent = "Guardar nueva contraseña";
        }
      }
    });
    return recoveryForm;
  }

  function enterPasswordRecovery(session) {
    if (recoveryMode && recoveryForm && !recoveryForm.hidden) {
      if (session) recoverySession = session;
      return;
    }
    if (!session || !session.user) {
      recoveryMode = false;
      recoverySession = null;
      try { window.localStorage.removeItem("nubenta_auth_recovery_pending_v1"); } catch (storageError) {}
      setAuthMode("login");
      showMessage("El enlace de recuperación venció o ya fue utilizado. Solicitá uno nuevo desde «Olvidé mi contraseña».", "error");
      return;
    }
    recoveryMode = true;
    recoverySession = session;
    lockApplication();
    var form = ensurePasswordRecoveryForm();
    if (authForm) authForm.style.display = "none";
    var tabs = authGate && authGate.querySelector(".auth-tabs");
    if (tabs) tabs.style.display = "none";
    var heading = $("#authHeading");
    var intro = $("#authIntro");
    if (heading) heading.textContent = "Creá una nueva contraseña";
    if (intro) intro.textContent = "Elegí una contraseña segura para volver a ingresar a tu espacio de NUBENTA.";
    form.hidden = false;
    showMessage("El enlace fue validado. Ingresá y confirmá tu nueva contraseña.", "success");
    window.setTimeout(function () {
      var field = $("#authNewPassword");
      if (field) field.focus();
    }, 0);
  }

  function setBusy(value, label) {
    authBusy = !!value;
    var submit = $("#authSubmit");
    var google = $("#authGoogle");
    var forgot = $("#authForgot");
    if (submit) {
      submit.disabled = authBusy;
      submit.textContent = authBusy ? (label || "Procesando…") : (authMode === "signup" ? "Crear cuenta gratis" : "Iniciar sesión");
    }
    if (google) google.disabled = authBusy;
    if (forgot) forgot.disabled = authBusy;
  }

  function lockApplication() {
    if (app) app.classList.add("auth-locked");
    if (authGate) authGate.classList.add("visible");
  }

  function unlockApplication() {
    if (authGate) authGate.classList.remove("visible");
    if (app) app.classList.remove("auth-locked");
  }

  function setAuthMode(mode) {
    authMode = mode === "login" ? "login" : "signup";
    var signup = authMode === "signup";
    var wrappers = ["authNameWrap","authCompanyWrap","authCountryWrap","authPhoneWrap","authAccountTypeWrap","authPromoWrap","authConsentWrap"];
    var requiredIds = ["authName","authCompany","authCountry","authPhone","authAccountType","authTerms","authPrivacy"];
    wrappers.forEach(function (id) {
      var element = document.getElementById(id);
      if (element) element.style.display = signup ? "" : "none";
    });
    requiredIds.forEach(function (id) {
      var element = document.getElementById(id);
      if (element) element.required = signup;
    });
    var password = $("#authPassword");
    var heading = $("#authHeading");
    var intro = $("#authIntro");
    var submit = $("#authSubmit");
    var tabSignup = $("#authTabSignup");
    var tabLogin = $("#authTabLogin");
    var google = $("#authGoogle");
    var forgot = $("#authForgot");
    if (password) {
      password.autocomplete = signup ? "new-password" : "current-password";
      password.placeholder = signup ? "Mínimo 8 caracteres" : "Tu contraseña";
      password.minLength = signup ? 8 : 0;
    }
    if (heading) heading.textContent = signup ? "Creá tu cuenta gratis" : "Ingresá a tu espacio";
    if (intro) intro.textContent = signup
      ? "Completá tus datos para comenzar los 15 días de prueba de NUBENTA."
      : "Ingresá con tu correo y contraseña para continuar trabajando.";
    if (submit) submit.innerHTML = signup ? 'Crear mi cuenta gratis <span aria-hidden="true">→</span>' : "Iniciar sesión";
    if (google) google.style.display = "";
    if (forgot) forgot.style.display = signup ? "none" : "";
    if (tabSignup) tabSignup.classList.toggle("active", signup);
    if (tabLogin) tabLogin.classList.toggle("active", !signup);
    if (authMessage) authMessage.classList.remove("visible", "auth-error");
  }

  function localStorageKey(userId, companyId, dataKey) {
    return "nubenta_" + userId + "_" + (companyId || "personal") + "_" + dataKey;
  }

  function digits(value) {
    return String(value == null ? "" : value).replace(/[^0-9]/g, "");
  }

  function isValidCuit(value) {
    var cuit = digits(value);
    if (!/^\d{11}$/.test(cuit)) return false;
    var weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    var total = 0;
    for (var i = 0; i < 10; i++) total += Number(cuit[i]) * weights[i];
    var checkDigit = 11 - (total % 11);
    if (checkDigit === 11) checkDigit = 0;
    else if (checkDigit === 10) checkDigit = 9;
    return checkDigit === Number(cuit[10]);
  }

  function invoiceFingerprint(invoice) {
    if (invoice && invoice.fingerprint) return String(invoice.fingerprint);
    return [
      invoice && invoice.receiverCuit,
      invoice && invoice.issuerCuit,
      invoice && invoice.invoiceType,
      invoice && invoice.pointOfSale,
      invoice && invoice.invoiceNumber
    ].map(function (value) { return String(value == null ? "" : value).trim().toLowerCase(); }).join("|");
  }

  function mapDatabaseInvoice(row) {
    var payload = row.source_payload || {};
    return {
      id: row.id,
      _dbId: row.id,
      _cloudStatus: "synced",
      companyId: row.company_id,
      receiverCuit: row.receiver_cuit,
      issuerCuit: row.issuer_cuit,
      supplierName: row.issuer_name,
      invoiceType: row.invoice_type,
      pointOfSale: row.point_of_sale,
      invoiceNumber: String(row.invoice_number || "").padStart(8, "0"),
      issuedAt: row.issued_at,
      dueDate: row.due_date || null,
      currencyCode: row.currency_code || "ARS",
      netAmount: Number(row.net_amount || 0),
      vatAmount: Number(row.vat_amount || 0),
      otherTaxes: Number(row.other_taxes || 0),
      totalAmount: Number(row.total_amount || 0),
      cae: row.cae || null,
      caeDueDate: row.cae_due_date || null,
      lineDescription: row.line_description || payload.lineDescription || "",
      sourceChannel: row.source_channel || "manual",
      sourceReference: row.source_reference || "",
      sourceFile: row.source_file_name || payload.sourceFile || "",
      fingerprint: row.fingerprint,
      status: row.status || "pending_review",
      statusLabel: row.status === "validated" ? "Revisada para gestión" : "Pendiente de revisión",
      managementCategory: row.management_category || row.classification || "A clasificar",
      suggestedCategory: row.management_category || row.classification || "A clasificar",
      classificationScore: Number(row.classification_score || 0),
      classificationReason: payload.classificationReason || "Registro sincronizado desde la base de datos.",
      classificationSector: row.company_sector_snapshot || "",
      companySectorSnapshot: row.company_sector_snapshot || "",
      classificationSource: payload.classificationSource || "database",
      accountingPeriod: row.accounting_period || "",
      receivedAt: row.received_at || row.created_at || new Date().toISOString(),
      reviewedAt: row.reviewed_at || null,
      paymentStatus: row.payment_status || "pending",
      documentAttached: !!row.file_object_path,
      fileObjectPath: row.file_object_path || null
    };
  }

  function toDatabaseInvoice(invoice, company) {
    var issuerCuit = digits(invoice.issuerCuit);
    var receiverCuit = digits(invoice.receiverCuit || (company && company.tax_id));
    var invoiceNumber = digits(invoice.invoiceNumber);
    var pointOfSale = Number(invoice.pointOfSale);
    var totalAmount = Number(invoice.totalAmount);
    var allowedSources = ["arca_portal_export", "email", "drive", "upload", "manual", "api", "spreadsheet_import"];
    var sourceChannel = allowedSources.indexOf(invoice.sourceChannel) >= 0 ? invoice.sourceChannel : "manual";

    if (!company || !company.id) throw new Error("No hay una empresa activa para asociar la factura.");
    if (!isValidCuit(receiverCuit)) throw new Error("La empresa activa no tiene un CUIT receptor válido.");
    if (!isValidCuit(issuerCuit)) throw new Error("El CUIT del emisor no es válido.");
    if (!String(invoice.supplierName || "").trim()) throw new Error("Falta la razón social del proveedor.");
    if (!String(invoice.invoiceType || "").trim()) throw new Error("Falta el tipo de comprobante.");
    if (!Number.isInteger(pointOfSale) || pointOfSale < 1 || pointOfSale > 99999) throw new Error("El punto de venta no es válido.");
    if (!/^\d+$/.test(invoiceNumber) || Number(invoiceNumber) <= 0) throw new Error("El número de comprobante no es válido.");
    if (!invoice.issuedAt || !/^\d{4}-\d{2}-\d{2}$/.test(String(invoice.issuedAt))) throw new Error("La fecha de emisión no es válida.");
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) throw new Error("El total del comprobante debe ser mayor que cero.");

    var fingerprint = invoiceFingerprint(invoice);
    var sourcePayload = {
      lineDescription: invoice.lineDescription || "",
      classificationReason: invoice.classificationReason || "",
      classificationSource: invoice.classificationSource || "sector_suggestion",
      sourceFile: invoice.sourceFile || invoice.sourceFileName || "",
      companyName: invoice.companyName || company.name || "",
      amountControlWarning: invoice.amountControlWarning || "",
      importedRow: invoice._excelSourceRow || null
    };

    return {
      company_id: company.id,
      receiver_cuit: receiverCuit,
      issuer_cuit: issuerCuit,
      issuer_name: String(invoice.supplierName || "").trim(),
      invoice_type: String(invoice.invoiceType || "").trim(),
      point_of_sale: pointOfSale,
      invoice_number: Number(invoiceNumber),
      issued_at: invoice.issuedAt,
      due_date: invoice.dueDate || null,
      currency_code: String(invoice.currencyCode || "ARS").toUpperCase() === "USD" ? "USD" : "ARS",
      net_amount: Number(invoice.netAmount || 0),
      vat_amount: Number(invoice.vatAmount || 0),
      other_taxes: Number(invoice.otherTaxes || 0),
      total_amount: totalAmount,
      cae: invoice.cae || null,
      cae_due_date: invoice.caeDueDate || null,
      source_channel: sourceChannel,
      source_reference: invoice.sourceReference || invoice.sourceFile || null,
      fingerprint: fingerprint,
      status: ["pending_review", "validated", "needs_review", "rejected", "voided"].indexOf(invoice.status) >= 0 ? invoice.status : "pending_review",
      classification: invoice.managementCategory || invoice.suggestedCategory || null,
      management_category: invoice.managementCategory || invoice.suggestedCategory || null,
      classification_score: Number(invoice.classificationScore || 0),
      accounting_period: invoice.accountingPeriod || String(invoice.issuedAt).slice(0, 7),
      payment_status: invoice.paymentStatus || "pending",
      source_file_name: invoice.sourceFile || invoice.sourceFileName || null,
      company_sector_snapshot: invoice.companySectorSnapshot || invoice.classificationSector || (company.business_sector || null),
      source_payload: sourcePayload,
      updated_at: new Date().toISOString()
    };
  }

  async function persistInvoiceBatch(invoices) {
    var sb = window.NUBENTA_SB;
    var company = window.NUBENTA_ACTIVE_COMPANY;
    var companyId = window.NUBENTA_ACTIVE_COMPANY_ID;
    if (window.NUBENTA_READ_ONLY || window.NUBENTA_ACTIVE_COMPANY_ROLE === "viewer") {
      return { ok: false, message: "Tu acceso está en modo de solo consulta. No podés sincronizar nuevas facturas." };
    }
    if (!sb || !window.NUBENTA_USER_ID || !companyId || !window.NUBENTA_MULTI_TENANT_READY) {
      return { ok: false, message: "No hay una sesión y empresa activa conectadas a Supabase." };
    }
    if (!window.NUBENTA_INVOICE_DB_READY) {
      return { ok: false, message: window.NUBENTA_INVOICE_DB_MESSAGE || "La tabla de facturas todavía no está habilitada. Aplicá 04_facturas_recibidas_migration.sql en Supabase." };
    }

    var prepared;
    try {
      prepared = (invoices || []).map(function (invoice) { return toDatabaseInvoice(invoice, company); });
    } catch (error) {
      return { ok: false, message: error.message || String(error) };
    }
    if (!prepared.length) return { ok: true, rows: [], duplicates: [] };

    var fingerprints = prepared.map(function (row) { return row.fingerprint; });
    var existingResult = await sb.from("supplier_invoices")
      .select("id,fingerprint")
      .eq("company_id", companyId)
      .in("fingerprint", fingerprints);
    if (existingResult.error) {
      return { ok: false, message: existingResult.error.message || "No se pudieron comprobar duplicados en la base." };
    }

    var existingByFingerprint = new Map();
    (existingResult.data || []).forEach(function (row) { existingByFingerprint.set(row.fingerprint, row.id); });

    var duplicates = [];
    var newPrepared = [];
    var sourceByFingerprint = new Map();
    prepared.forEach(function (row, index) {
      var original = invoices[index];
      if (existingByFingerprint.has(row.fingerprint)) {
        duplicates.push({ fingerprint: row.fingerprint, invoice: original, databaseId: existingByFingerprint.get(row.fingerprint) });
      } else {
        newPrepared.push(row);
        sourceByFingerprint.set(row.fingerprint, original);
      }
    });

    var insertedByFingerprint = new Map();
    if (newPrepared.length) {
      var insertResult = await sb.from("supplier_invoices").insert(newPrepared).select("id,fingerprint");
      if (insertResult.error) {
        return { ok: false, message: insertResult.error.message || "No se pudieron guardar las facturas en la base." };
      }
      (insertResult.data || []).forEach(function (row) { insertedByFingerprint.set(row.fingerprint, row.id); });
    }

    var savedRows = [];
    sourceByFingerprint.forEach(function (original, fingerprint) {
      savedRows.push(Object.assign({}, original, {
        _dbId: insertedByFingerprint.get(fingerprint) || null,
        _cloudStatus: "synced",
        fingerprint: fingerprint
      }));
    });
    return { ok: true, rows: savedRows, duplicates: duplicates };
  }

  async function persistInvoice(invoice) {
    var result = await persistInvoiceBatch([invoice]);
    if (!result.ok) return result;
    if (result.duplicates && result.duplicates.length) {
      return { ok: false, duplicate: true, message: "Este comprobante ya existe en la bandeja de la empresa activa." };
    }
    return { ok: true, invoice: result.rows[0] || invoice };
  }

  async function syncPendingInvoices(invoices) {
    if (!window.NUBENTA_INVOICE_DB_READY) {
      return { ok: false, message: window.NUBENTA_INVOICE_DB_MESSAGE || "La bandeja central todavía no está disponible." };
    }
    var rows = (invoices || []).map(function (row) { return Object.assign({}, row); });
    var pending = rows.filter(function (row) { return !row._dbId && row._cloudStatus !== "synced"; });
    if (!pending.length) return { ok: true, rows: rows, synced: 0, failed: [] };

    var batchResult = await persistInvoiceBatch(pending);
    var syncedByFingerprint = new Map();
    var failed = [];

    if (batchResult.ok) {
      (batchResult.rows || []).forEach(function (row) {
        syncedByFingerprint.set(invoiceFingerprint(row), row);
      });
      (batchResult.duplicates || []).forEach(function (duplicate) {
        if (duplicate.invoice) {
          syncedByFingerprint.set(invoiceFingerprint(duplicate.invoice), Object.assign({}, duplicate.invoice, {
            _dbId: duplicate.databaseId,
            _cloudStatus: "synced"
          }));
        }
      });
      rows = rows.map(function (row) {
        return syncedByFingerprint.get(invoiceFingerprint(row)) || row;
      });
      return { ok: true, rows: rows, synced: syncedByFingerprint.size, failed: [] };
    }

    // Un registro antiguo incompleto no debe bloquear la sincronización de los demás.
    for (var i = 0; i < pending.length; i++) {
      var item = pending[i];
      var single = await persistInvoiceBatch([item]);
      if (single.ok && single.rows && single.rows.length) {
        syncedByFingerprint.set(invoiceFingerprint(item), single.rows[0]);
      } else if (single.ok && single.duplicates && single.duplicates.length) {
        var duplicate = single.duplicates[0];
        syncedByFingerprint.set(invoiceFingerprint(item), Object.assign({}, item, {
          _dbId: duplicate.databaseId,
          _cloudStatus: "synced"
        }));
      } else {
        failed.push({ invoiceId: item.id, message: single.message || "No se pudo sincronizar este comprobante." });
      }
    }
    rows = rows.map(function (row) {
      return syncedByFingerprint.get(invoiceFingerprint(row)) || row;
    });
    return { ok: true, rows: rows, synced: syncedByFingerprint.size, failed: failed };
  }

  async function updateDatabaseInvoice(invoice, changes) {
    var sb = window.NUBENTA_SB;
    var companyId = window.NUBENTA_ACTIVE_COMPANY_ID;
    var databaseId = invoice && (invoice._dbId || invoice.databaseId);
    if (!databaseId) return { ok: true, skipped: true };
    if (window.NUBENTA_READ_ONLY || window.NUBENTA_ACTIVE_COMPANY_ROLE === "viewer") {
      return { ok: false, message: "Tu acceso está en modo de solo consulta. No podés modificar facturas." };
    }
    if (!sb || !companyId || !window.NUBENTA_MULTI_TENANT_READY) {
      return { ok: false, message: "No hay una empresa conectada para actualizar esta factura." };
    }

    var patch = { updated_at: new Date().toISOString() };
    if (Object.prototype.hasOwnProperty.call(changes, "managementCategory")) {
      patch.management_category = changes.managementCategory;
      patch.classification = changes.managementCategory;
      patch.classification_score = Number(changes.classificationScore == null ? 100 : changes.classificationScore);
    }
    if (Object.prototype.hasOwnProperty.call(changes, "status")) {
      patch.status = changes.status;
      patch.reviewed_at = changes.status === "validated" ? new Date().toISOString() : null;
      patch.reviewed_by = changes.status === "validated" ? window.NUBENTA_USER_ID : null;
    }
    if (Object.prototype.hasOwnProperty.call(changes, "paymentStatus")) {
      patch.payment_status = changes.paymentStatus;
    }

    var result = await sb.from("supplier_invoices")
      .update(patch)
      .eq("id", databaseId)
      .eq("company_id", companyId)
      .select("id")
      .maybeSingle();
    if (result.error) return { ok: false, message: result.error.message || "No se pudo actualizar la factura." };
    if (!result.data) return { ok: false, message: "La factura no está disponible para esta empresa o tu usuario no tiene permiso." };
    return { ok: true };
  }

  window.NUBENTA_PERSIST_INVOICE = persistInvoice;
  window.NUBENTA_PERSIST_INVOICE_BATCH = persistInvoiceBatch;
  window.NUBENTA_UPDATE_INVOICE = updateDatabaseInvoice;
  window.NUBENTA_SYNC_PENDING_INVOICES = syncPendingInvoices;

  async function loadCompanyWorkspaceData(userId, companyId) {
    var result = await window.NUBENTA_SB.from("company_workspace_data")
      .select("data_key,payload")
      .eq("company_id", companyId);
    if (result.error) {
      window.NUBENTA_WORKSPACE_DB_READY = false;
      window.NUBENTA_WORKSPACE_DB_MESSAGE = result.error.message || "No se pudo leer el espacio de trabajo en la nube.";
      throw new Error("No se pudo abrir el espacio multiempresa. Verificá que esté aplicada 01_multiempresa_migration.sql. " + window.NUBENTA_WORKSPACE_DB_MESSAGE);
    }
    (result.data || []).forEach(function (row) {
      try {
        localStorage.setItem(localStorageKey(userId, companyId, row.data_key), JSON.stringify(row.payload));
      } catch (error) {
        console.warn("NUBENTA: no se pudo restaurar la clave " + row.data_key, error);
      }
    });
    window.NUBENTA_WORKSPACE_DB_READY = true;
  }

  async function loadCompanyInvoices(userId, company) {
    var companyId = company.id;
    var result = await window.NUBENTA_SB.from("supplier_invoices")
      .select("*")
      .eq("company_id", companyId)
      .order("issued_at", { ascending: false });
    if (result.error) {
      window.NUBENTA_INVOICE_DB_READY = false;
      window.NUBENTA_INVOICE_DB_MESSAGE = result.error.message || "La tabla de facturas no está disponible.";
      return;
    }

    var key = localStorageKey(userId, companyId, "supplier_invoices");
    var localRows = [];
    try { localRows = JSON.parse(localStorage.getItem(key) || "[]") || []; } catch (error) { localRows = []; }
    var merged = new Map();
    localRows.forEach(function (row) { merged.set(invoiceFingerprint(row), row); });
    (result.data || []).map(mapDatabaseInvoice).forEach(function (row) {
      merged.set(invoiceFingerprint(row), row);
    });
    try { localStorage.setItem(key, JSON.stringify(Array.from(merged.values()))); } catch (error) {
      window.NUBENTA_INVOICE_DB_READY = false;
      window.NUBENTA_INVOICE_DB_MESSAGE = "No se pudieron guardar localmente los comprobantes descargados.";
      return;
    }
    window.NUBENTA_INVOICE_DB_READY = true;
    window.NUBENTA_INVOICE_DB_MESSAGE = "";
  }

  window.NUBENTA_REFRESH_INVOICE_DATA = async function () {
    if (!window.NUBENTA_SB || !window.NUBENTA_USER_ID || !window.NUBENTA_ACTIVE_COMPANY_ID || !window.NUBENTA_ACTIVE_COMPANY) {
      window.NUBENTA_INVOICE_DB_READY = false;
      window.NUBENTA_INVOICE_DB_MESSAGE = "No hay una sesión y empresa activa.";
      return false;
    }
    await loadCompanyInvoices(window.NUBENTA_USER_ID, window.NUBENTA_ACTIVE_COMPANY);
    return !!window.NUBENTA_INVOICE_DB_READY;
  };

  function setConnectionStatus(text, kind) {
    if (!connectionPill) return;
    connectionPill.textContent = text;
    connectionPill.className = "nubenta-connection-pill" + (kind ? " " + kind : "");
    connectionPill.title = text;
  }

  function ensureAccountControls() {
    var topbar = $(".topbar");
    if (!topbar) return;
    if (!document.getElementById("nubentaAccountTools")) {
      var tools = document.createElement("div");
      tools.id = "nubentaAccountTools";
      tools.className = "nubenta-account-tools";
      tools.innerHTML =
        '<span class="nubenta-account-email" id="nubentaAccountEmail"></span>' +
        '<label class="nubenta-company-label" for="nubentaCompanySelect">Empresa</label>' +
        '<select id="nubentaCompanySelect" aria-label="Empresa activa"></select>' +
        '<span id="nubentaConnectionPill" class="nubenta-connection-pill">Conectando</span>' +
        '<button type="button" id="nubentaSignOut" class="btn ghost nubenta-signout">Salir</button>';
      var actions = topbar.querySelector(".top-actions");
      topbar.insertBefore(tools, actions || null);
    }
    connectionPill = $("#nubentaConnectionPill");
    var companySelect = $("#nubentaCompanySelect");
    if (companySelect) {
      companySelect.addEventListener("change", async function () {
        var companyId = companySelect.value;
        var membership = activeMemberships.find(function (item) { return item.company_id === companyId; });
        var company = activeCompanies.find(function (item) { return item.id === companyId; });
        if (!membership || !company) return;
        companySelect.disabled = true;
        setConnectionStatus("Cambiando empresa…", "pending");
        try {
          var rpc = await window.NUBENTA_SB.rpc("nubenta_set_default_company", { p_company_id: companyId });
          if (rpc.error) throw rpc.error;
          await activateCompany(company, membership);
          if (typeof window.renderModule === "function") window.renderModule();
        } catch (error) {
          console.error("NUBENTA company switch:", error);
          setConnectionStatus("No se pudo cambiar", "error");
          companySelect.value = window.NUBENTA_ACTIVE_COMPANY_ID || "";
          alert("No se pudo cambiar la empresa activa. " + (error.message || ""));
        } finally {
          companySelect.disabled = false;
        }
      });
    }
    var signOut = $("#nubentaSignOut");
    if (signOut) signOut.onclick = async function () {
      signOut.disabled = true;
      try {
        var result = await window.NUBENTA_SB.auth.signOut();
        if (result.error) throw result.error;
      } catch (error) {
        console.error("NUBENTA sign out:", error);
        alert("No se pudo cerrar la sesión: " + (error.message || ""));
      } finally {
        signOut.disabled = false;
      }
    };
  }

  function renderCompanySelect(selectedId) {
    var select = $("#nubentaCompanySelect");
    if (!select) return;
    select.innerHTML = activeCompanies.map(function (company) {
      return '<option value="' + escapeHtml(company.id) + '">' + escapeHtml(company.name || "Empresa") + '</option>';
    }).join("");
    select.value = selectedId || "";
    select.disabled = activeCompanies.length <= 1;
  }

  function updateTrialState(profile) {
    var end = profile && profile.trial_ends_at ? Date.parse(profile.trial_ends_at) : null;
    var status = String(profile && profile.subscription_status || "trial");
    var activeSubscription = status === "active";
    var trialActive = status === "trial" && Number.isFinite(end) && end >= Date.now();
    var readOnly = !activeSubscription && !trialActive;
    window.NUBENTA_READ_ONLY = readOnly;
    var banner = $("#authReadonlyBanner");
    if (banner) banner.classList.toggle("visible", readOnly);
    var pill = $("#trialStatusPill");
    if (pill) {
      if (activeSubscription) pill.textContent = "Suscripción activa";
      else if (trialActive) {
        var days = Math.max(1, Math.ceil((end - Date.now()) / 86400000));
        pill.textContent = "Prueba gratis · " + days + (days === 1 ? " día restante" : " días restantes");
      } else pill.textContent = "Prueba finalizada · solo consulta";
    }
    var trialButton = $("#trialBtn");
    if (trialButton && readOnly) trialButton.textContent = "Elegir un plan";
  }

  async function activateCompany(company, membership) {
    window.NUBENTA_ACTIVE_COMPANY_ID = company.id;
    window.NUBENTA_ACTIVE_COMPANY_ROLE = membership.role;
    window.NUBENTA_ACTIVE_COMPANY = company;
    window.NUBENTA_MULTI_TENANT_READY = true;
    window.NUBENTA_SYNC_ERROR = null;

    var existing = {};
    try {
      existing = JSON.parse(localStorage.getItem(localStorageKey(window.NUBENTA_USER_ID, company.id, "company_profile")) || "{}") || {};
    } catch (error) { existing = {}; }
    var companyProfile = Object.assign({}, existing, {
      name: company.name || "",
      companyName: company.name || "",
      cuit: company.tax_id || "",
      businessSector: company.business_sector || "",
      updatedAt: new Date().toISOString()
    });
    try {
      localStorage.setItem(localStorageKey(window.NUBENTA_USER_ID, company.id, "company_profile"), JSON.stringify(companyProfile));
    } catch (error) {
      console.warn("NUBENTA: no se pudo guardar el perfil local de empresa.", error);
    }

    renderCompanySelect(company.id);
    await loadCompanyWorkspaceData(window.NUBENTA_USER_ID, company.id);
    await loadCompanyInvoices(window.NUBENTA_USER_ID, company);

    if (window.NUBENTA_WORKSPACE_DB_READY && window.NUBENTA_INVOICE_DB_READY) {
      setConnectionStatus("Conectado · facturas y datos", "good");
    } else if (window.NUBENTA_WORKSPACE_DB_READY) {
      setConnectionStatus("Conectado · facturas pendientes", "pending");
    } else {
      setConnectionStatus("Conexión incompleta", "error");
    }
  }

  async function loadUserWorkspace(user) {
    if (bootingUserId === user.id) return;
    bootingUserId = user.id;
    lockApplication();
    setConnectionStatus("Preparando empresa…", "pending");

    try {
      var profileResult = await window.NUBENTA_SB.from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      if (profileResult.error) {
        throw new Error("No se pudo leer el perfil. Ejecutá primero supabase-setup.sql y 01_multiempresa_migration.sql. " + profileResult.error.message);
      }
      if (!profileResult.data) {
        throw new Error("La cuenta existe, pero no se encontró su perfil de NUBENTA. Revisá el trigger de creación de perfiles de supabase-setup.sql.");
      }

      var profile = profileResult.data;
      window.NUBENTA_PROFILE = {
        id: user.id,
        email: user.email || "",
        full_name: profile.full_name || user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name) || "",
        company_name: profile.company_name || "",
        country_code: user.user_metadata && user.user_metadata.country_code || "AR",
        country_name: user.user_metadata && user.user_metadata.country_name || "Argentina",
        phone: user.user_metadata && user.user_metadata.phone || "",
        account_type: user.user_metadata && user.user_metadata.account_type || "",
        promo_code: user.user_metadata && user.user_metadata.promo_code || "",
        trial_started_at: profile.trial_started_at || null,
        trial_ends_at: profile.trial_ends_at || null,
        subscription_status: profile.subscription_status || "trial",
        subscription_plan: profile.subscription_plan || null,
        default_company_id: profile.default_company_id || null
      };
      updateTrialState(window.NUBENTA_PROFILE);

      var membershipResult = await window.NUBENTA_SB.from("company_members")
        .select("company_id,role,status")
        .eq("user_id", user.id)
        .eq("status", "active");
      if (membershipResult.error) {
        throw new Error("No está disponible la estructura multiempresa. Ejecutá 01_multiempresa_migration.sql. " + membershipResult.error.message);
      }
      activeMemberships = membershipResult.data || [];
      if (!activeMemberships.length) {
        throw new Error("Tu cuenta todavía no tiene una empresa activa asociada. Revisá el aprovisionamiento multiempresa antes de operar.");
      }

      var companyIds = activeMemberships.map(function (item) { return item.company_id; });
      var companiesResult = await window.NUBENTA_SB.from("companies")
        .select("id,name,legal_name,business_category,business_subcategory,country_code")
        .in("id", companyIds);
      if (companiesResult.error) {
        throw new Error("No se pudieron leer las empresas asociadas. " + companiesResult.error.message);
      }
      activeCompanies = companiesResult.data || [];

      // Los campos fiscales y de rubro llegan en la migración de facturas recibidas.
      var fiscalResult = await window.NUBENTA_SB.from("companies")
        .select("id,tax_id,business_sector")
        .in("id", companyIds);
      if (!fiscalResult.error) {
        var fiscalById = new Map((fiscalResult.data || []).map(function (item) { return [item.id, item]; }));
        activeCompanies = activeCompanies.map(function (company) {
          return Object.assign({}, company, fiscalById.get(company.id) || {});
        });
      }

      var defaultId = window.NUBENTA_PROFILE.default_company_id;
      var activeCompany = activeCompanies.find(function (company) { return company.id === defaultId; }) || activeCompanies[0];
      var membership = activeMemberships.find(function (item) { return item.company_id === activeCompany.id; });
      if (!activeCompany || !membership) {
        throw new Error("No se encontró una empresa disponible para esta cuenta.");
      }

      await activateCompany(activeCompany, membership);
      ensureAccountControls();
      renderCompanySelect(activeCompany.id);
      var email = $("#nubentaAccountEmail");
      if (email) email.textContent = user.email || "";
      unlockApplication();
      if (typeof window.renderModule === "function") window.renderModule();
      if (window.NUBENTA_WORKSPACE_DB_READY && !window.NUBENTA_INVOICE_DB_READY) {
        console.warn("NUBENTA: el espacio está conectado, pero la tabla de facturas aún no está disponible: " + window.NUBENTA_INVOICE_DB_MESSAGE);
      }
    } catch (error) {
      console.error("NUBENTA workspace bootstrap:", error);
      showMessage(error.message || "No se pudo preparar tu espacio de trabajo.", "error");
      setConnectionStatus("Configuración pendiente", "error");
      lockApplication();
    } finally {
      bootingUserId = null;
    }
  }

  function resetSessionState() {
    window.NUBENTA_USER_ID = null;
    window.NUBENTA_PROFILE = null;
    window.NUBENTA_ACTIVE_COMPANY_ID = null;
    window.NUBENTA_ACTIVE_COMPANY = null;
    window.NUBENTA_ACTIVE_COMPANY_ROLE = null;
    window.NUBENTA_MULTI_TENANT_READY = false;
    window.NUBENTA_WORKSPACE_DB_READY = false;
    window.NUBENTA_INVOICE_DB_READY = false;
    window.NUBENTA_READ_ONLY = false;
    activeMemberships = [];
    activeCompanies = [];
    if (connectionPill) setConnectionStatus("Sesión cerrada", "");
    lockApplication();
  }

  async function handleSession(session) {
    if (!session || !session.user) {
      resetSessionState();
      setAuthMode("signup");
      return;
    }
    window.NUBENTA_USER_ID = session.user.id;
    if (bootingUserId !== session.user.id) {
      await loadUserWorkspace(session.user);
    }
  }

  function initAuthEvents() {
    if (window.NUBENTA_AUTH_EVENTS_READY) return;
    window.NUBENTA_AUTH_EVENTS_READY = true;

    if (authForm) {
      authForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (authBusy) return;
        var email = ($("#authEmail") && $("#authEmail").value || "").trim().toLowerCase();
        var password = $("#authPassword") && $("#authPassword").value || "";
        var fullName = ($("#authName") && $("#authName").value || "").trim();
        var companyName = ($("#authCompany") && $("#authCompany").value || "").trim();
        var countrySelect = $("#authCountry");
        var countryCode = countrySelect ? countrySelect.value : "AR";
        var countryName = countrySelect && countrySelect.selectedOptions && countrySelect.selectedOptions[0] ? countrySelect.selectedOptions[0].textContent.trim() : "Argentina";
        var phone = ($("#authPhone") && $("#authPhone").value || "").trim();
        var accountType = ($("#authAccountType") && $("#authAccountType").value || "").trim();
        var promoCode = ($("#authPromoCode") && $("#authPromoCode").value || "").trim();
        var termsAccepted = !!($("#authTerms") && $("#authTerms").checked);
        var privacyAccepted = !!($("#authPrivacy") && $("#authPrivacy").checked);
        if (!email || !password || password.length < 8) {
          showMessage("Ingresá un correo válido y una contraseña de al menos 8 caracteres.", "error");
          return;
        }
        if (authMode === "signup" && (!fullName || !companyName || !countryCode || !phone || phone.replace(/\D/g, "").length < 8 || !accountType)) {
          showMessage("Completá nombre, empresa, país, teléfono y tipo de cuenta para continuar.", "error");
          return;
        }
        if (authMode === "signup" && (!termsAccepted || !privacyAccepted)) {
          showMessage("Para crear tu cuenta, aceptá los Términos de Uso y la Política de Privacidad.", "error");
          return;
        }

        setBusy(true, authMode === "signup" ? "Creando cuenta…" : "Ingresando…");
        try {
          if (authMode === "signup") {
            var signup = await window.NUBENTA_SB.auth.signUp({
              email: email,
              password: password,
              options: {
                data: { full_name: fullName, company_name: companyName, country_code: countryCode, country_name: countryName, phone: phone, account_type: accountType, promo_code: promoCode, terms_accepted_at: new Date().toISOString(), privacy_accepted_at: new Date().toISOString(), consent_version: "2026-12-31" },
                emailRedirectTo: authEmailRedirectUrl()
              }
            });
            if (signup.error) throw signup.error;
            if (signup.data && signup.data.session) {
              showMessage("Cuenta creada. Estamos preparando tu empresa…", "success");
              await handleSession(signup.data.session);
            } else {
              setAuthMode("login");
              showMessage("Te enviamos un correo para confirmar la cuenta. Abrí ese mensaje y verificá tu dirección; después vas a poder ingresar.", "success");
            }
          } else {
            var login = await window.NUBENTA_SB.auth.signInWithPassword({ email: email, password: password });
            if (login.error) throw login.error;
            if (login.data && login.data.session) await handleSession(login.data.session);
          }
        } catch (error) {
          showMessage(error.message || "No se pudo completar la operación.", "error");
        } finally {
          setBusy(false);
        }
      });
    }

    var google = $("#authGoogle");
    if (google) google.addEventListener("click", async function () {
      if (authBusy) return;
      setBusy(true, "Conectando con Google…");
      try {
        var result = await window.NUBENTA_SB.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: authRedirectUrl() }
        });
        if (result.error) throw result.error;
      } catch (error) {
        showMessage("No se pudo iniciar el acceso con Google. Verificá que el proveedor Google esté habilitado en Supabase. " + (error.message || ""), "error");
        setBusy(false);
      }
    });

    var forgot = $("#authForgot");
    if (forgot) forgot.addEventListener("click", async function () {
      var email = ($("#authEmail") && $("#authEmail").value || "").trim().toLowerCase();
      if (!email) {
        showMessage("Ingresá tu correo para enviarte el enlace de recuperación.", "error");
        $("#authEmail") && $("#authEmail").focus();
        return;
      }
      setBusy(true, "Enviando enlace…");
      try {
        var result = await window.NUBENTA_SB.auth.resetPasswordForEmail(email, {
          redirectTo: authEmailRedirectUrl()
        });
        if (result.error) throw result.error;
        showMessage("Si el correo está registrado, vas a recibir un enlace para recuperar tu contraseña.", "success");
      } catch (error) {
        showMessage(error.message || "No se pudo enviar el enlace de recuperación.", "error");
      } finally {
        setBusy(false);
      }
    });

    if ($("#authTabSignup")) $("#authTabSignup").addEventListener("click", function () { setAuthMode("signup"); });
    if ($("#authTabLogin")) $("#authTabLogin").addEventListener("click", function () { setAuthMode("login"); });
  }

  function injectAccountStyles() {
    if (document.getElementById("nubentaAccountStyles")) return;
    var style = document.createElement("style");
    style.id = "nubentaAccountStyles";
    style.textContent =
      ".auth-recovery-form[hidden]{display:none!important}" +
      ".nubenta-account-tools{display:flex;align-items:center;gap:8px;min-width:0;margin-left:auto}" +
      ".nubenta-account-email{max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:11px}" +
      ".nubenta-company-label{color:var(--muted);font-size:11px;font-weight:700}" +
      ".nubenta-account-tools select{max-width:190px;min-width:120px;padding:8px 10px;border-radius:9px;border:1px solid var(--line);background:#09182d;color:var(--text);font:inherit;font-size:12px}" +
      ".nubenta-connection-pill{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;padding:6px 9px;color:var(--muted);font-size:10px;white-space:nowrap}" +
      ".nubenta-connection-pill.good{border-color:#287c65;color:#83e3bd;background:#0d302b}" +
      ".nubenta-connection-pill.pending{border-color:#8a6a32;color:#f2cf89;background:#332a19}" +
      ".nubenta-connection-pill.error{border-color:#85465a;color:#ffd9df;background:#382332}" +
      ".nubenta-signout{padding:8px 10px;font-size:11px}" +
      "body.light .nubenta-account-tools select{background:#f8fbff;color:#123f50;border-color:#b8cbe1}" +
      "@media(max-width:1050px){.nubenta-account-email{display:none}.nubenta-connection-pill{display:none}}" +
      "@media(max-width:780px){.nubenta-account-tools{gap:5px}.nubenta-company-label{display:none}.nubenta-account-tools select{max-width:130px;min-width:95px}.nubenta-signout{padding:8px;font-size:10px}}";
    document.head.appendChild(style);
  }

  async function start() {
    lockApplication();
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      showMessage("No se cargó la biblioteca de Supabase. Revisá la conexión a Internet y volvé a abrir NUBENTA.", "error");
      return;
    }
    var config = window.NUBENTA_SUPABASE_CONFIG;
    if (!config || !config.url || !config.anonKey) {
      showMessage("Falta completar la configuración pública de Supabase. No se habilitará el acceso hasta configurarla.", "error");
      return;
    }

    try {
      window.NUBENTA_SB = window.supabase.createClient(config.url, config.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: "pkce"
        }
      });
      injectAccountStyles();
      ensureAccountControls();
      initAuthEvents();

      try {
        recoveryMode = window.localStorage.getItem("nubenta_auth_recovery_pending_v1") === "1";
      } catch (storageError) {
        recoveryMode = false;
      }
      var recoveryEventSeen = false;
      var authChange = window.NUBENTA_SB.auth.onAuthStateChange(function (event, session) {
        if (event === "PASSWORD_RECOVERY") recoveryEventSeen = true;
        var recoveryEvent = event === "PASSWORD_RECOVERY";
        var wasInRecovery = recoveryMode || recoveryEvent;
        window.setTimeout(function () {
          if (recoveryEvent) {
            enterPasswordRecovery(session);
            return;
          }
          if (wasInRecovery) {
            if (session) recoverySession = session;
            return;
          }
          handleSession(session).catch(function (error) {
            console.error("NUBENTA auth state:", error);
            showMessage(error.message || "No se pudo cargar la cuenta.", "error");
          });
        }, 0);
      });
      authSubscription = authChange && authChange.data && authChange.data.subscription;

      var sessionResult = await window.NUBENTA_SB.auth.getSession();
      if (sessionResult.error) throw sessionResult.error;
      var restoredSession = sessionResult.data && sessionResult.data.session;
      if (recoveryEventSeen || recoveryMode) {
        enterPasswordRecovery(restoredSession || recoverySession);
      } else {
        await handleSession(restoredSession);
      }
    } catch (error) {
      console.error("NUBENTA auth init:", error);
      showMessage("No se pudo iniciar la conexión segura. " + (error.message || ""), "error");
      lockApplication();
    }
  }

  window.NUBENTA_AUTH_READY = start();
})();