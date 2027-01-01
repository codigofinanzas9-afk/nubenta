#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const appPath = path.join(root, "app.html");
const app = fs.readFileSync(appPath, "utf8");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const solutionDir = path.join(root, "soluciones");
const solutionPages = new Set(fs.readdirSync(solutionDir).filter((name) => name.endsWith(".html")));
const authPath = path.join(root, "auth-gate.js");
const auth = fs.readFileSync(authPath, "utf8");
const authConfirmPath = path.join(root, "auth-confirm.html");
const authConfirm = fs.readFileSync(authConfirmPath, "utf8");
const provisioningMigration = fs.readFileSync(path.join(root, "06_private_provisioning_triggers.sql"), "utf8");

function check(name, fn) {
  try {
    fn();
    process.stdout.write("PASS  " + name + "\n");
  } catch (error) {
    process.stderr.write("FAIL  " + name + "\n" + (error.stack || error) + "\n");
    process.exitCode = 1;
  }
}


check("el isotipo NUBENTA del encabezado principal tiene el brillo animado de marca", () => {
  assert.ok(home.includes('class="brand-symbol brand-symbol-glow"'), "El logo de la portada debe usar el efecto luminoso.");
  assert.ok(home.includes('id="nubenta-home-brand-glow"'), "La portada debe cargar los estilos del isotipo animado.");
  assert.ok(home.includes("nubentaHomeLogoOrbit"), "El isotipo debe tener una animación orbital.");
  assert.ok(home.includes("prefers-reduced-motion:reduce"), "La animación debe respetar la preferencia de movimiento reducido.");
});

check("la portada presenta un recorrido comercial claro y sin bloques repetidos", () => {
  const mainMarkup = home.match(/<main id="mainContent"[^>]*>([\s\S]*?)<\/main>/);
  assert.ok(mainMarkup, "Debe existir un único contenedor principal.");
  assert.match(mainMarkup[0], /home-loading/, "La portada debe tener un único estado inicial de carga.");
  assert.doesNotMatch(mainMarkup[1], /<section class="home-/, "No debe quedar una copia antigua del contenido debajo del primer render.");
  const renderStart = home.indexOf("function renderHome()");
  const renderEnd = home.indexOf("\nfunction renderPage(", renderStart);
  assert.ok(renderStart >= 0 && renderEnd > renderStart, "Debe existir un único renderizador de la portada.");
  const renderer = home.slice(renderStart, renderEnd);
  assert.match(renderer, /home-sales-screen/, "La portada debe utilizar la nueva pantalla comercial.");
  assert.match(renderer, /Todo tu negocio/);
  assert.match(renderer, /En un solo lugar/);
  assert.match(renderer, /Más orden para trabajar/);
  assert.match(renderer, /home-sales-float-top/);
  assert.match(renderer, /home-sales-float-bottom/);
  assert.match(home, /nubenta-home-premium-polish/);
  assert.match(home, /homeSalesFloat/);
  assert.match(renderer, /Probar gratis 15 días/);
  assert.match(renderer, /Conocer las soluciones/);
  assert.match(renderer, /home-sales-window/, "Debe mostrar una vista del producto junto al mensaje comercial.");
  assert.match(renderer, /id="prueba-gratis"/, "La prueba debe tener un destino directo desde las fichas de solución.");
  assert.match(home, /target\?\.scrollIntoView\(\{behavior:\x27smooth\x27,block:\x27start\x27\}\)/, "Los enlaces internos de la portada deben desplazarse hasta su destino.");
  for (const label of ["Panel general", "Excel inteligente", "Bancos"]) {
    assert.ok(renderer.includes(label), "Debe ofrecer la demostración " + label + ".");
  }
  assert.match(renderer, /data-home-sales-tab/);
  assert.match(renderer, /data-home-sales-slide/);
  assert.match(renderer, /data-home-sales-prev/);
  assert.match(renderer, /data-home-sales-next/);
  assert.match(renderer, /showHomeSalesSlide/);
  assert.match(renderer, /Coincidencias sugeridas/);
  assert.match(renderer, /Relacioná las columnas/);
  assert.match(home, /home-sales-tabs/);
  assert.match(home, /home-sales-slide\[hidden\]/);
  assert.match(home, /home-sales-caption-controls/);
  assert.match(renderer, /Maqueta ilustrativa · Datos ficticios/, "La vista de producto debe identificarse como demostrativa.");
  for (const id of ["para-quien","soluciones-destacadas","como-funciona","planes"]) assert.ok(renderer.includes('id="' + id + '"'), "Falta el destino comercial " + id + ".");
  assert.equal((renderer.match(/class="home-daily-card"/g)||[]).length, 6, "La portada debe presentar seis soluciones cotidianas, sin repetir tarjetas.");
  const nicheAt=renderer.indexOf('id="para-quien"'), solutionsAt=renderer.indexOf('id="soluciones-destacadas"'), howAt=renderer.indexOf('id="como-funciona"'), trialAt=renderer.indexOf('id="planes"');
  assert.ok(nicheAt < solutionsAt && solutionsAt < howAt && howAt < trialAt, "El recorrido debe avanzar de rubro a soluciones, uso y prueba.");
  for (const route of ["erp-integral.html","finanzas-y-contabilidad.html","impuestos-arca.html","excel-inteligente.html","nubenta-estudios.html","conciliacion-bancaria.html"]) assert.ok(renderer.includes(route), "Falta el acceso a " + route + ".");
  assert.match(home, /body\.nubenta-home-screen-mode \.footer\{display:none\}/, "La portada no debe sumar un pie de página fuera de pantalla.");
  assert.match(home, /<body class="light nubenta-home-screen-mode">/, "El pie debe estar oculto desde el primer render, sin saltos.");
  assert.match(home, /home-sales-window-body\{grid-template-columns:66px minmax\(0,1fr\);min-height:210px\}/, "La vista debe compactarse en teléfonos.");
  assert.match(renderer, /nubenta-home-screen-mode/, "El modo de portada debe activarse al entrar.");
  assert.match(home, /classList\.remove\('nubenta-home-screen-mode'/, "Al salir de la portada debe limpiarse el modo de pantalla inicial.");
  const ids = [...home.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  const repeatedIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  assert.deepEqual(repeatedIds, [], "No deben existir identificadores duplicados.");
});

check("las soluciones se descubren desde el menú y cada una conserva su página individual", () => {
  assert.ok(home.includes("Todo tu negocio, en un solo lugar."), "La marca debe conservar su eslogan.");
  assert.ok(home.includes("item[3]||slug(name)"), "El menú debe resolver rutas normales y slugs personalizados.");
  for (const page of [
    "erp-integral.html", "finanzas-y-contabilidad.html", "compras-y-proveedores.html",
    "ventas-y-crm.html", "inventarios-y-logistica.html", "impuestos-arca.html",
    "nubenta-estudios.html", "excel-inteligente.html", "factura-electronica.html",
    "comprobantes-inteligentes.html", "conciliacion-bancaria.html", "integraciones.html",
    "ajuste-por-inflacion.html", "sueldos-y-gestion-laboral.html", "gestor-de-tareas.html"
  ]) assert.ok(solutionPages.has(page), "Falta la página de solución " + page);
  for (const name of [
    "ERP integral", "Finanzas y contabilidad", "Compras y proveedores", "Ventas y CRM",
    "Inventarios y logística", "Impuestos ARCA", "NUBENTA Estudios", "Excel Inteligente",
    "Factura electrónica", "Conciliación bancaria", "Sueldos"
  ]) assert.ok(home.includes(name), "El menú debe ofrecer acceso a " + name + ".");
  assert.ok(home.includes("sueldos-y-gestion-laboral"), "Sueldos debe conservar su ruta personalizada.");
});

check("el registro solicita los datos del cliente, acepta términos y conserva la prueba de 15 días", () => {
  assert.match(app, /id="authCountry"/);
  assert.match(app, /id="authPhone"/);
  assert.match(app, /id="authAccountType"/);
  assert.match(app, /id="authPromoCode"/);
  assert.match(app, /id="authTerms"[^>]*required/);
  assert.match(app, /id="authPrivacy"[^>]*required/);
  assert.match(app, /href="\.\/terminos\.html"/);
  assert.match(app, /href="\.\/privacidad\.html"/);
  assert.match(app, /id="authTabSignup"/);
  assert.match(app, /id="authGoogle"/);
  assert.match(auth, /country_code: countryCode/);
  assert.match(auth, /account_type: accountType/);
  assert.match(auth, /terms_accepted_at/);
  assert.match(auth, /privacy_accepted_at/);
  assert.match(auth, /function setAuthMode\(mode\)/);
  assert.match(auth, /wrappers\.forEach/);
  assert.match(auth, /requiredIds\.forEach/);
  assert.match(app, /Tu negocio en orden\. Vos, enfocado en crecer\./);
  assert.match(app, /Todo en un mismo lugar/);
  assert.match(app, /Pensada para tu equipo/);
  assert.match(app, /Decisiones con contexto/);
  assert.match(app, /15 días/);
  assert.match(app, /Sin tarjeta, sin pago inicial y sin cobros automáticos/);
  assert.match(app, /Después, vos decidís/);
  assert.match(app, /Vas a conocer el precio y qué incluye cada plan antes de contratar/);
  assert.doesNotMatch(app, /class="auth-assurance-grid"/, "El registro no debe repetir garantías en cuatro tarjetas.");
  const terms = fs.readFileSync(path.join(root, "terminos.html"), "utf8");
  const privacy = fs.readFileSync(path.join(root, "privacidad.html"), "utf8");
  assert.match(terms, /15 días/);
  assert.match(terms, /No se solicita tarjeta/);
  assert.match(terms, /cobro automático/);
  assert.match(privacy, /Google Drive/);
  assert.match(privacy, /datos personales/);
});

check("el espacio de trabajo usa el nuevo tablero visual premium", () => {
  assert.ok(app.includes("nubenta-app-experience.css?v=20261231-banner-orbit-1"), "La app debe cargar el sistema visual con el registro nuevo.");
  assert.ok(app.includes("class=\"home-hero home-hero-premium nb-app-hero\""), "El panel principal debe tener la nueva portada visual.");
  assert.ok(app.includes("./assets/nubenta-ai-workspace.webp"), "La portada debe usar la imagen de plataforma generada para NUBENTA.");
  assert.ok(app.includes('data-ai-open="true">✦ Explorar NUBENTA IA'), "El panel debe ofrecer acceso visible al asistente.");
  const visualCss = fs.readFileSync(path.join(root, "nubenta-app-experience.css"), "utf8");
  assert.ok(visualCss.includes(".nb-app-hero-art"), "La portada debe tener un área visual propia.");
  assert.ok(visualCss.includes(".home-kpis-premium"), "Los indicadores deben tener una presentación destacada.");
  assert.ok(visualCss.includes(".home-dashboard-grid"), "El tablero debe ordenar los paneles analíticos.");
  assert.ok(visualCss.includes("prefers-reduced-motion"), "Las animaciones deben respetar accesibilidad.");
  assert.ok(fs.existsSync(path.join(root, "assets", "nubenta-ai-workspace.webp")), "Debe existir la imagen de la plataforma.");
});

check("la página de Sueldos diferencia capacidades previstas de funciones habilitadas", () => {
  const source = fs.readFileSync(path.join(solutionDir, "sueldos-y-gestion-laboral.html"), "utf8");
  assert.match(source, /Módulo en desarrollo/);
  assert.match(source, /Convenios y categorías/);
  assert.match(source, /Libro de Sueldos Digital/);
  assert.match(source, /Retenciones de cuarta categoría/);
  assert.match(source, /no están habilitadas/);
  assert.match(source, /NO ES UNA LIQUIDACIÓN REAL/);
});

check("la portada vende la prueba de 15 días en el primer pantallazo", () => {
  const renderStart = home.indexOf("function renderHome()");
  const renderEnd = home.indexOf("\nfunction renderPage(", renderStart);
  const renderer = home.slice(renderStart, renderEnd);
  assert.match(renderer, /Probar gratis 15 días/);
  assert.match(renderer, /Sin tarjeta/);
  assert.match(renderer, /Diseñada para Argentina/);
  assert.match(renderer, /home-sales-primary/);
  assert.match(renderer, /home-sales-secondary/);
  assert.match(home, /min-height:calc\(100svh - 82px\)/, "La portada debe ajustarse al alto disponible de pantalla.");
  assert.match(home, /@media\(max-width:560px\)/, "La pantalla debe adaptarse a teléfonos.");
});

check("las páginas de solución muestran guías completas con navegación fija y breadcrumb", () => {
  const aliases = new Set(["activos-y-presupuestos.html"]);
  for (const name of solutionPages) {
    const source = fs.readFileSync(path.join(solutionDir, name), "utf8");
    if (aliases.has(name)) {
      assert.ok(source.includes('window.location.replace("../index.html#'), name + " debe conservar la redirección del alias.");
      continue;
    }
    assert.match(source, /<!doctype html>/i, name + " debe ser un documento HTML completo.");
    assert.match(source, /header[^>]*|<header/i, name + " debe incluir encabezado.");
    assert.ok(source.includes("position:sticky") || source.includes("position: sticky"), name + " debe mantener la navegación fija.");
    assert.match(source, /<nav class="nav" id="mainNav"/, name + " debe incluir el menú comercial compartido.");
    assert.ok(source.includes("Todo tu negocio, en un solo lugar."), name + " debe mostrar el eslogan oficial.");
    assert.ok(!source.includes("Tus números claros. Tu negocio en control."), name + " no debe conservar el eslogan anterior.");
    assert.match(source, /id="menu-soluciones"/, name + " debe incluir el desplegable de soluciones.");
    assert.match(source, /id="menu-industrias"/, name + " debe incluir el desplegable de industrias.");
    assert.match(source, /id="menu-recursos"/, name + " debe incluir el desplegable de recursos.");
    assert.match(source, /id="menu-nosotros"/, name + " debe incluir el desplegable de nosotros.");
    assert.match(source, /Probar gratis 15 días/, name + " debe mostrar el CTA de prueba.");
    assert.match(source, /id="landingThemeBtn"/, name + " debe incluir el selector de tema.");
    assert.ok(source.includes('<p class="crumb">') && source.includes("Soluciones"), name + " debe mostrar la ruta de navegación.");
    assert.ok(source.includes('href="../index.html#soluciones"') || source.includes('href="../index.html#soluciones-destacadas"'), name + " debe permitir volver al listado de soluciones.");
    assert.match(source, /Recorrido visual ilustrativo/, name + " debe aclarar que la demostración es ilustrativa.");
    assert.match(source, /<nav class="index(?: nbf-index)?"/, name + " debe incluir el índice de navegación.");
    const featurePages = new Set([
      "factura-electronica.html", "comprobantes-inteligentes.html", "conciliacion-bancaria.html",
      "integraciones.html", "ajuste-por-inflacion.html", "sueldos-y-gestion-laboral.html", "gestor-de-tareas.html"
    ]);
    const minimumLength = featurePages.has(name) ? 6500 : 8000;
    assert.ok(source.length > minimumLength, name + " debe contener contenido comercial desarrollado.");
  }
});

const productTourPath = path.join(root, "nubenta-product-tour.js");
const productTour = fs.readFileSync(productTourPath, "utf8");
const productTourCss = fs.readFileSync(path.join(root, "nubenta-product-tour.css"), "utf8");
const navigation = fs.readFileSync(path.join(root, "nubenta-navigation.js"), "utf8");

check("los temas claro y oscuro se aplican de forma excluyente y coordinada en las fichas", () => {
  assert.match(navigation, /classList\.toggle\(["']dark-theme["'],\s*dark\)/);
  assert.match(navigation, /classList\.toggle\(["']light["'],\s*!dark\)/);
  assert.match(navigation, /dataset\.nubentaTheme=dark\?"dark":"light"/);
  assert.match(productTourCss, /body\.light \.nbt-tour-compact/);
  assert.match(productTourCss, /body\.dark-theme \.nbt-tour-compact/);
  assert.match(productTourCss, /nubenta-solutions-banner\.webp/);
  assert.match(productTourCss, /nbtBannerSweep/);
  assert.match(productTourCss, /\.nbt-tour-copy h3\{color:#173f50\}/);
});


const industryExperience = fs.readFileSync(path.join(root, "nubenta-industry-experience.js"), "utf8");
const industryExperienceCss = fs.readFileSync(path.join(root, "nubenta-industry-experience.css"), "utf8");

const resourceExperience = fs.readFileSync(path.join(root, "nubenta-resource-experience.js"), "utf8");
const resourceExperienceCss = fs.readFileSync(path.join(root, "nubenta-resource-experience.css"), "utf8");

check("Recursos tiene tableros BI reales de catálogo y navegación horizontal por seis secciones", () => {
  assert.match(home, /nubenta-resource-experience\.js/);
  assert.match(home, /nubenta-resource-experience\.css/);
  assert.ok(home.indexOf('src="./nubenta-resource-experience.js"') < home.indexOf("<script>"),
    "El renderizador de Recursos debe cargarse antes del enrutador.");
  assert.match(home, /if\(isResource\)\s*\{\s*document\.body\.classList\.add\('nubenta-resource-screen-mode'\)/);
  assert.match(home, /window\.renderNubentaResourceExperience\(title\)/);
  assert.ok(home.includes("classList.remove('nubenta-home-screen-mode','nubenta-industry-screen-mode','nubenta-resource-screen-mode','nubenta-about-screen-mode')"));
  assert.ok(home.includes("classList.remove('nubenta-industry-screen-mode','nubenta-resource-screen-mode','nubenta-about-screen-mode')"));
  for (const title of [
    "Centro de ayuda", "Tutoriales de uso", "Capacitación",
    "Guías contables y fiscales", "Actualidad empresarial", "Preguntas frecuentes"
  ]) assert.ok(resourceExperience.includes('t:"' + title + '"'), "Falta el tablero de " + title + ".");
  for (const count of ['n:"05"','n:"04"','n:"09"','n:"15"']) {
    assert.ok(resourceExperience.includes(count), "Falta un total de contenido real: " + count);
  }
  for (const feature of [
    "resource-bi-kpis", "resource-bi-donut", "resource-bi-bars", "resource-bi-topic-grid",
    "resource-bi-process", "data-resource-prev", "data-resource-next", "data-resource-dot",
    "pointerup", "CATÁLOGO DE CONTENIDOS", "QUÉ VAS A ENCONTRAR",
    "PRÓXIMAMENTE"
  ]) assert.ok(resourceExperience.includes(feature) || resourceExperienceCss.includes(feature),
    "Falta la visualización o interacción " + feature + ".");
  assert.match(resourceExperience, /aria-live="polite"/);
  assert.match(resourceExperienceCss, /body\.nubenta-resource-screen-mode #mainContent\{height:calc\(100dvh/);
  assert.match(resourceExperienceCss, /touch-action:pan-y/);
  assert.match(resourceExperienceCss, /prefers-reduced-motion:reduce/);
  assert.match(resourceExperienceCss, /@media\(max-width:680px\)/);
  assert.doesNotThrow(() => new Function(resourceExperience), "El renderizador BI de Recursos debe tener JavaScript válido.");
});

check("Industrias presenta una experiencia horizontal de tres pantallas, tarjeta luminosa y gestos", () => {
  assert.match(home, /nubenta-industry-experience\.js/);
  assert.match(home, /nubenta-industry-experience\.css/);
  assert.ok(home.indexOf('src="./nubenta-industry-experience.js"') < home.indexOf("<script>"),
    "El renderizador de industrias debe estar cargado antes del enrutador principal.");
  assert.match(home, /if\(isIndustry\)\s*\{\s*document\.body\.classList\.add\('nubenta-industry-screen-mode'\)/);
  assert.match(home, /window\.renderNubentaIndustryExperience\(/);
  assert.match(home, /classList\.remove\('nubenta-home-screen-mode'[^)]*'nubenta-industry-screen-mode'/);
  assert.match(home, /classList\.remove\([^)]*'nubenta-industry-screen-mode'/);
  for (const industry of [
    "Comercio minorista", "Manufactura e industria", "Agroindustria",
    "Construcción y proyectos", "Distribuidores y mayoristas",
    "Droguerías y laboratorios", "Hotelería y turismo", "Empresas de servicios",
    "Estudios contables", "Corporaciones y PyMEs", "Educación y formación"
  ]) assert.ok(industryExperience.includes('"' + industry + '"'), "Falta el contenido propio de " + industry + ".");
  for (const feature of [
    "industry-light-card", "industryBorderOrbit", "industry-card-core",
    "industry-slider-track", "industry-slider-viewport", "industry-capability-grid",
    "industry-flow-list", "data-industry-prev", "data-industry-next",
    "data-industry-dot", "pointerup", "ArrowRight", "ArrowLeft"
  ]) assert.ok(industryExperience.includes(feature) || industryExperienceCss.includes(feature),
    "Falta el componente de interacción " + feature + ".");
  assert.match(industryExperience, /aria-live="polite"/);
  assert.match(industryExperienceCss, /body\.nubenta-industry-screen-mode #mainContent\{height:calc\(100dvh/);
  assert.match(industryExperienceCss, /touch-action:pan-y/);
  assert.match(industryExperienceCss, /prefers-reduced-motion:reduce/);
  assert.match(industryExperienceCss, /@media\(max-width:680px\)/);
  assert.doesNotThrow(() => new Function(industryExperience), "El carrusel de Industrias debe ser JavaScript válido.");
});

check("el menú desplegable de las páginas internas lleva a todos los apartados correctos", () => {
  assert.ok(navigation.includes("function slugifyNubenta(value)"), "Debe generar rutas a partir del nombre real de cada sección.");
  assert.ok(navigation.includes('"../index.html#"+slugifyNubenta(item[0])'), "Las secciones deben llevar al identificador completo del enrutador.");
  const slugify = value => String(value).toLocaleLowerCase("es-AR").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const [title, expected] of [
    ["Centro de ayuda", "centro-de-ayuda"],
    ["Tutoriales de uso", "tutoriales-de-uso"],
    ["Capacitación", "capacitacion"],
    ["Guías contables y fiscales", "guias-contables-y-fiscales"],
    ["Actualidad empresarial", "actualidad-empresarial"],
    ["Preguntas frecuentes", "preguntas-frecuentes"],
    ["Manufactura e industria", "manufactura-e-industria"],
    ["Por qué elegir NUBENTA", "por-que-elegir-nubenta"],
    ["Empresas que eligen NUBENTA", "empresas-que-eligen-nubenta"]
  ]) {
    assert.equal(slugify(title), expected, "El menú debe apuntar al apartado real: " + title);
  }
  for (const stale of ["../index.html#centro-ayuda", "../index.html#tutoriales", "../index.html#guias", "../index.html#actualidad", "../index.html#preguntas", "../index.html#manufactura", "../index.html#por-que", "../index.html#empresas"]) {
    assert.ok(!navigation.includes(stale), "No debe quedar una ruta antigua: " + stale);
  }
  assert.doesNotThrow(() => new Function(navigation), "El menú y sus rutas deben tener JavaScript válido.");
});

check("cada solución carga su recorrido visual y Excel mantiene una ficha individual", () => {
  assert.ok(home.includes('nubenta-product-tour.css'), "La portada debe cargar los estilos del recorrido visual.");
  assert.ok(home.includes('nubenta-product-tour.js'), "La portada debe cargar el módulo visual de Excel.");
  const excelPage = fs.readFileSync(path.join(solutionDir, "excel-inteligente.html"), "utf8");
  assert.match(excelPage, /<title>Excel Inteligente \| NUBENTA<\/title>/);
  assert.ok(productTour.includes('"excel-inteligente"'), "Excel debe conservar su recorrido visual individual.");
  assert.ok(navigation.includes("nubenta-product-tour.css"), "La navegación debe cargar el estilo común en las soluciones.");
  assert.ok(navigation.includes("nubenta-product-tour.js"), "La navegación debe cargar el carrusel común en las soluciones.");
  for (const name of solutionPages) {
    if (name === "activos-y-presupuestos.html") continue;
    const source = fs.readFileSync(path.join(solutionDir, name), "utf8");
    assert.ok(source.includes("nubenta-navigation.js"), name + " debe cargar la navegación común y el recorrido.");
  }
  for (const slug of [
    "factura-electronica", "sueldos-y-gestion-laboral", "excel-inteligente",
    "erp-integral", "finanzas-y-contabilidad", "compras-y-proveedores",
    "ventas-y-crm", "inventarios-y-logistica", "produccion", "recursos-humanos",
    "impuestos-arca", "activos-fijos-y-presupuestos", "nubenta-estudios",
    "nubenta-ia", "google-drive", "conciliacion-bancaria",
    "comprobantes-inteligentes", "integraciones", "ajuste-por-inflacion", "gestor-de-tareas"
  ]) {
    assert.ok(productTour.includes('"' + slug + '"'), "Falta el recorrido del módulo " + slug + ".");
  }
  assert.match(productTour, /data-prev/);
  assert.match(productTour, /data-next/);
  assert.match(productTour, /setInterval/);
  assert.match(productTourCss, /prefers-reduced-motion/);
  assert.ok(productTourCss.includes("body.nbt-single-screen-mode"), "El modo de solución debe controlar la altura de la ventana.");
  assert.ok(productTourCss.includes("overflow:hidden"), "La ficha no debe exigir desplazamiento vertical.");
  assert.ok(productTourCss.includes("max-height:680px"), "La vista debe adaptarse a pantallas de poca altura.");
  assert.ok(productTour.includes("ASÍ SE ORGANIZA EL TRABAJO"), "Cada ficha debe usar el encabezado visual común.");
  assert.ok(productTour.includes("screen(d,s)+'<div class=\"nbt-tour-copy\""), "La pantalla del producto debe aparecer antes del texto.");
  assert.ok(productTour.includes("main.replaceChildren(section)"), "La ficha debe mostrar solo el recorrido visual y retirar contenido largo.");
  assert.ok(productTour.includes("nbt-single-screen-mode") && productTour.includes("main.replaceChildren(section)"), "Cada solución debe reemplazar el contenido largo por una sola pantalla.");
  assert.ok(productTourCss.includes(".nbt-tour-compact .nbt-tour-slide{") && productTourCss.includes("grid-template-columns:minmax(0,1.25fr) minmax(250px,.75fr)"), "El carrusel debe mostrar la pantalla a la izquierda y el texto a la derecha.");
  assert.ok(productTour.includes("DESLIZÁ LA PANTALLA"), "El carrusel debe indicar que la pantalla se puede deslizar.");
  for (const name of solutionPages) {
    if (name === "activos-y-presupuestos.html") continue;
    const source = fs.readFileSync(path.join(solutionDir, name), "utf8");
    assert.ok(source.includes("nubenta-navigation.js?v=20270101-solution-catalog-3"), name + " debe cargar la navegación compartida con temas coordinados.");
  }
});

check("el JavaScript del recorrido visual es sintácticamente válido", () => {
  new Function(productTour);
});

const bankPdfPath = path.join(root, "nubenta-bank-pdf.js");
const bankPdfSource = fs.readFileSync(bankPdfPath, "utf8");
const bankPdfCss = fs.readFileSync(path.join(root, "nubenta-bank-pdf.css"), "utf8");
const bankSolution = fs.readFileSync(path.join(solutionDir, "conciliacion-bancaria.html"), "utf8");

check("la conciliación bancaria permite leer extractos PDF y revisar cruces antes de guardar", () => {
  assert.ok(app.includes('id="bankPdfBtn"'), "Debe existir el botón para seleccionar un PDF.");
  assert.ok(app.includes('id="bankPdfFile"'), "Debe existir el selector de archivos PDF.");
  assert.ok(app.includes('id="bankPdfPreview"'), "Debe existir la vista previa antes de guardar.");
  assert.ok(app.includes("NUBENTA_BANK_TOOLS"), "El lector debe guardar dentro del espacio de trabajo de NUBENTA.");
  assert.ok(app.includes("bank_pdf_imports"), "Debe conservarse el historial de extractos importados.");
  assert.ok(app.includes('id="bankPdfDrop"'), "Debe permitir arrastrar y soltar el extracto.");
  assert.ok(app.includes('id="bankPdfYear"'), "Debe permitir indicar el año para fechas abreviadas.");
  assert.ok(app.includes("requestedModule"), "La aplicación debe admitir acceso directo a un módulo.");
  assert.ok(app.includes('id="b_direction"'), "Los movimientos manuales deben distinguir débitos y créditos.");
  assert.match(bankPdfSource, /MAX_MOVEMENTS/);
  assert.match(bankPdfSource, /normalizeDateForMatch/);
  assert.ok(bankSolution.includes("../app.html?module=1"), "La página comercial debe abrir directamente Conciliación Bancaria.");
  assert.ok(app.includes("data-bank-match"), "Las coincidencias sugeridas deben requerir confirmación.");
  assert.ok(app.includes("sourceFile"), "Cada movimiento importado debe conservar el nombre del PDF de origen.");
  assert.match(bankPdfSource, /pdfjs-dist@/);
  assert.match(bankPdfSource, /MAX_FILE_BYTES/);
  assert.match(bankPdfSource, /MAX_PAGES/);
  assert.match(bankPdfSource, /directionUnknown/);
  assert.match(bankPdfSource, /No se modificó ningún registro/);
  assert.match(bankPdfSource, /PDF escaneados|PDF escaneado|OCR/);
  assert.match(bankPdfCss, /bank-pdf-drop/);
  assert.match(bankPdfCss, /prefers-reduced-motion/);
  assert.match(bankSolution, /extractos bancarios en PDF/);
  assert.match(bankSolution, /PDF escaneados necesitan OCR/);
});

check("el lector PDF interpreta importes y fechas argentinas", () => {
  const sandboxWindow = {};
  const sandboxDocument = { readyState: "complete", addEventListener() {}, getElementById() { return null; } };
  vm.runInNewContext(bankPdfSource, { window: sandboxWindow, document: sandboxDocument, console, Date, Math, Number, String, Set, RegExp, Intl });
  const utils = sandboxWindow.NUBENTA_BANK_PDF_UTILS;
  assert.ok(utils, "El lector debe exponer funciones de validación para sus pruebas.");
  assert.equal(utils.parseAmount("1.234,56"), 1234.56);
  assert.equal(utils.parseAmount("-1.234,56"), -1234.56);
  assert.equal(utils.parseAmount("(1,234.56)"), -1234.56);
  assert.equal(utils.parseAmount("1.250,00-"), -1250);
  assert.equal(utils.parseDate("31/12/26", 2026), "2026-12-31");
  assert.equal(utils.parseDate("2026-07-05", 2026), "2026-07-05");
  const grouped = utils.groupTextItems([
    { str: "Fecha", transform: [1, 0, 0, 1, 10, 100] },
    { str: "Importe", transform: [1, 0, 0, 1, 110, 100] },
    { str: "01/06/2026", transform: [1, 0, 0, 1, 10, 80] },
    { str: "1.250,00", transform: [1, 0, 0, 1, 110, 80] }
  ]);
  assert.equal(grouped.length, 2, "Debe agrupar los textos por renglón.");
  assert.match(grouped[1].text, /01\/06\/2026/);
  const header = utils.columnHeader(utils.groupTextItems([
    { str: "Fecha", transform: [1, 0, 0, 1, 10, 100] },
    { str: "Concepto", transform: [1, 0, 0, 1, 80, 100] },
    { str: "Débito", transform: [1, 0, 0, 1, 250, 100] },
    { str: "Crédito", transform: [1, 0, 0, 1, 350, 100] },
    { str: "Saldo", transform: [1, 0, 0, 1, 450, 100] }
  ]));
  const debitLine = utils.groupTextItems([
    { str: "06/06/2026", transform: [1, 0, 0, 1, 10, 80] },
    { str: "PAGO PROVEEDOR", transform: [1, 0, 0, 1, 80, 80] },
    { str: "1.250,00-", transform: [1, 0, 0, 1, 250, 80] },
    { str: "0,00", transform: [1, 0, 0, 1, 350, 80] },
    { str: "5.000,00", transform: [1, 0, 0, 1, 450, 80] }
  ])[0];
  const debit = utils.parseTransactionLine(debitLine, header, 2026, 1);
  assert.equal(debit.date, "2026-06-06");
  assert.equal(debit.desc, "PAGO PROVEEDOR");
  assert.equal(debit.amount, -1250);
  assert.equal(debit.direction, "debit");
  const creditLine = utils.groupTextItems([
    { str: "07/06/2026", transform: [1, 0, 0, 1, 10, 70] },
    { str: "TRANSFERENCIA RECIBIDA", transform: [1, 0, 0, 1, 80, 70] },
    { str: "0,00", transform: [1, 0, 0, 1, 250, 70] },
    { str: "1.250,00", transform: [1, 0, 0, 1, 350, 70] },
    { str: "6.250,00", transform: [1, 0, 0, 1, 450, 70] }
  ])[0];
  const credit = utils.parseTransactionLine(creditLine, header, 2026, 1);
  assert.equal(credit.amount, 1250);
  assert.equal(credit.direction, "credit");
  const match = utils.findSuggestedMatch(
    { date: "2026-06-06", desc: "Pago proveedor", amount: -1250, directionUnknown: false },
    [{ origin: "Contabilidad", date: "2026-06-06", desc: "Pago proveedor", amount: -1250, done: false }]
  );
  assert.equal(match.status, "suggested");
  assert.equal(match.index, 0);
});

check("el JavaScript del lector PDF es sintácticamente válido", () => {
  new Function(bankPdfSource);
});

check("app.html contiene un bloque JavaScript inline sintácticamente válido", () => {
  const blocks = [...app.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .filter((source) => source.trim());
  assert.ok(blocks.length > 0, "No se encontró ningún script inline.");
  for (const source of blocks) new Function(source);
});

check("auth-gate.js contiene JavaScript sintácticamente válido", () => {
  new Function(auth);
});

check("el cliente de autenticación utiliza PKCE", () => {
  assert.match(auth, /flowType:\s*["']pkce["']/);
  assert.match(auth, /detectSessionInUrl:\s*true/);
});

check("Google vuelve a la app y los correos usan el callback PKCE dedicado", () => {
  assert.match(auth, /options: \{ redirectTo: authRedirectUrl\(\) \}/);
  assert.match(auth, /emailRedirectTo: authEmailRedirectUrl\(\)/);
  assert.match(auth, /redirectTo: authEmailRedirectUrl\(\)/);
  assert.doesNotMatch(auth, /redirectTo:\s*window\.location\.origin\s*\+/);
});

check("la recuperación de contraseña valida y guarda la nueva contraseña", () => {
  assert.match(auth, /PASSWORD_RECOVERY/);
  assert.match(auth, /authRecoveryForm/);
  assert.match(auth, /password !== confirmPassword/);
  assert.match(auth, /auth\.updateUser\(\{ password: password \}\)/);
  assert.match(auth, /minlength="8"/);
});

check("el callback de correo compila y verifica tokens de confirmación/recuperación", () => {
  const scripts = [...authConfirm.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1]).filter((source) => source.trim());
  assert.ok(scripts.length > 0, "No se encontró JavaScript en auth-confirm.html.");
  for (const source of scripts) new Function(source);
  assert.match(authConfirm, /auth\.verifyOtp\(\{ token_hash: tokenHash, type: type \}\)/);
  assert.match(authConfirm, /type !== "email" && type !== "recovery"/);
  assert.match(authConfirm, /replaceState/);
  assert.match(authConfirm, /nubenta_auth_recovery_pending_v1/);
});

check("el alta y la recuperación por correo redirigen al callback PKCE", () => {
  assert.match(auth, /function authEmailRedirectUrl\(\)/);
  assert.match(auth, /emailRedirectTo: authEmailRedirectUrl\(\)/);
  assert.match(auth, /redirectTo: authEmailRedirectUrl\(\)/);
  assert.match(auth, /nubenta_auth_recovery_pending_v1/);
});

check("los disparadores de aprovisionamiento quedan en el esquema privado", () => {
  for (const name of [
    "nubenta_create_profile",
    "nubenta_provision_default_company",
    "nubenta_add_company_creator_as_owner"
  ]) {
    assert.ok(provisioningMigration.toLowerCase().includes(
      "alter function public." + name + "() set schema private"
    ), "Falta mover " + name + " al esquema privado.");
    assert.ok(provisioningMigration.toLowerCase().includes(
      "revoke all on function private." + name + "()"
    ), "Falta revocar EXECUTE en " + name + ".");
  }
  assert.match(provisioningMigration, /set search_path = pg_catalog/);
});

const sectorsStart = app.indexOf("const NUBENTA_INVOICE_SECTORS=");
const classifierStart = app.indexOf("function classifySupplierInvoice(", sectorsStart);
const sectorSaveStart = app.indexOf("async function saveInvoiceSector(", classifierStart);
const demoStart = app.indexOf("function renderInvoiceDemoPreview(", sectorSaveStart);
const receivedStart = app.indexOf("function receivedInvoices(", demoStart);

check("la lógica de clasificación y demostración está presente", () => {
  assert.ok(sectorsStart >= 0 && classifierStart > sectorsStart);
  assert.ok(sectorSaveStart > classifierStart);
  assert.ok(demoStart > sectorSaveStart && receivedStart > demoStart);
});

let sandbox;
if ([sectorsStart, classifierStart, sectorSaveStart, demoStart, receivedStart].every((x) => x >= 0)) {
  sandbox = {
    window: { NUBENTA_DEMO_INVOICE_SECTOR: "commerce_retail" },
    console,
    esc: (value) => String(value ?? "").replace(/[&<>"]/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
    }[char])),
    invoiceMoney: (amount, currency) => currency + " " + amount,
    table: (_headers, rows) => "<table>" + rows.join("") + "</table>",
    currentInvoiceSector: () => ""
  };
  vm.createContext(sandbox);

  check("la clasificación inteligente cubre los 17 rubros", () => {
    const setup = app.slice(sectorsStart, classifierStart) +
      app.slice(classifierStart, sectorSaveStart);
    vm.runInContext(setup, sandbox, { timeout: 1000 });
    const sectors = vm.runInContext("NUBENTA_INVOICE_SECTORS", sandbox);
    assert.equal(sectors.length, 17, "La lista debe mantener los 17 rubros.");

    const failures = [];
    for (const sector of sectors) {
      vm.runInContext("window.NUBENTA_DEMO_INVOICE_SECTOR = " +
        JSON.stringify(sector.value) + ";", sandbox);
      const html = vm.runInContext(app.slice(demoStart, receivedStart) +
        "\nrenderInvoiceDemoPreview();", sandbox, { timeout: 1000 });
      if (!html.includes("Datos ficticios")) failures.push(sector.value);
      if (html.includes("<strong>A clasificar</strong>")) failures.push(sector.value + " (sin sugerencia)");
    }
    assert.deepEqual(failures, [], "Rubros sin ejemplo clasificado: " + failures.join(", "));
  });

  check("la demostración no ejecuta escrituras ni persistencia", () => {
    const demoSource = app.slice(demoStart, receivedStart);
    assert.doesNotMatch(demoSource, /localStorage|\.from\s*\(|\.insert\s*\(|\.update\s*\(|set\s*\(\s*['"]supplier_invoices/);
    assert.match(demoSource, /Proveedor ficticio Alfa/);
    assert.match(demoSource, /No se guardan/);
  });
}

check("sin CUIT válido, el alta real permanece deshabilitada", () => {
  assert.match(app, /<fieldset \$\{hasValidReceiverCuit\?'':'disabled'\}/);
  assert.match(app, /Disponible cuando se configure el CUIT receptor real/);
  assert.match(app, /const company=invoiceCompanyIdentity\(\),hasValidReceiverCuit=nubentaValidCuit\(company\.cuit\)/);
});

check("el guardado real valida el CUIT receptor antes de persistir", () => {
  const start = app.indexOf("async function saveReceivedInvoice(");
  const end = app.indexOf("\nfunction ", start + 20);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  assert.match(source, /nubentaValidCuit\(receiverCuit\)/);
  assert.ok(source.indexOf("nubentaValidCuit(receiverCuit)") < source.indexOf("NUBENTA_PERSIST_INVOICE"));
});

check("el asistente de puesta en marcha mide avances con registros reales y ofrece tres pasos", () => {
  const start = app.indexOf("function renderOnboardingGuide()");
  const end = app.indexOf("\nfunction homeDashboard()", start + 20);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  assert.match(source, /currentInvoiceSector\(\)/);
  assert.match(source, /get\('accounts',\[\]\)/);
  assert.match(source, /get\('journal',\[\]\)/);
  assert.match(source, /Dej[aá] NUBENTA lista para tu empresa/);
  assert.match(source, /data-home-open=/);
  assert.match(source, /completed\/steps\.length/);
});

check("el panel inicial invita a configurar el rubro cuando la empresa aún no lo tiene", () => {
  const start = app.indexOf("function homeDashboard()");
  const end = app.indexOf("\nfunction ", start + 20);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  assert.match(source, /if\(!currentInvoiceSector\(\)\)tasks\.push\(\[32,/);
  assert.match(source, /Configurar el rubro de tu empresa/);
  assert.match(source, /data-home-open="\$\{t\[0\]\}"/);
});

check("las recomendaciones por rubro cubren los 17 sectores y abren módulos existentes", () => {
  const start = app.indexOf("const NUBENTA_SECTOR_MODULES=");
  const end = app.indexOf("function renderOnboardingGuide()", start + 20);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  assert.match(source, /function renderSectorRecommendations\(\)/);
  const mapping = source.match(/const NUBENTA_SECTOR_MODULES=\{([\s\S]*?)\n\};/);
  assert.ok(mapping, "Debe existir un mapa explícito de recomendaciones.");
  const keys = [...mapping[1].matchAll(/([a-z_]+):\[[0-9,]+\]/g)].map(x => x[1]);
  assert.equal(keys.length, 17, "Cada rubro debe tener recomendaciones.");
  for (const key of keys) {
    assert.match(source, new RegExp(key + ":\\[[0-9,]+\\]"));
  }
  assert.match(source, /data-module=/);
  assert.match(app, /\$\{renderSectorRecommendations\(\)\}/);
  assert.match(source, /no activan procesos ni realizan registros/);
});

check("la guía de controles operativos ofrece tres controles para los 17 rubros sin ejecutar registros", () => {
  const start = app.indexOf("const NUBENTA_SECTOR_CONTROLS=");
  const end = app.indexOf("function renderSectorRecommendations()", start + 20);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  const entries = [...source.matchAll(/([a-z_]+):\[\[/g)].map(x => x[1]);
  assert.equal(entries.length, 17, "Cada rubro debe tener una guía operativa.");
  for (const key of entries) {
    assert.match(source, new RegExp(key + ":\\[\\['"));
  }
  const rendererStart = app.indexOf("function renderSectorRecommendations()");
  const rendererEnd = app.indexOf("function renderOnboardingGuide()", rendererStart);
  const renderer = app.slice(rendererStart, rendererEnd);
  assert.match(renderer, /CONTROLES DE GESTIÓN SUGERIDOS/);
  assert.match(renderer, /Rutina de control sugerida/);
  assert.match(renderer, /no registra operaciones ni determina obligaciones contables o fiscales/);
  assert.doesNotMatch(renderer, /\bset\s*\(|persistInvoice|persistBatch/);
});

check("la configuración inicial propone ingresos, gastos, compras y stock para los 17 rubros sin persistir", () => {
  const start = app.indexOf("const NUBENTA_SECTOR_SETUP=");
  const end = app.indexOf("function renderSectorRecommendations()", start);
  assert.ok(start >= 0 && end > start);
  const source = app.slice(start, end);
  const mapping = source.match(/const NUBENTA_SECTOR_SETUP=\{([\s\S]*?)\n\};/);
  assert.ok(mapping, "Debe existir un mapa de configuración inicial.");
  const keys = [...mapping[1].matchAll(/([a-z_]+):\{income:/g)].map(x => x[1]);
  assert.equal(keys.length, 17, "Cada rubro debe tener una configuración sugerida.");
  assert.match(source, /BORRADOR DE CONFIGURACIÓN/);
  assert.match(source, /Todavía no se aplica/);
  assert.match(source, /data-module="10"/);
  assert.match(source, /data-module="19"/);
  assert.match(source, /data-module="8"/);
  assert.doesNotMatch(source, /localStorage|\.from\s*\(|\.insert\s*\(|persistInvoice|persistBatch/);
});

check("la vista distingue la bandeja real del modo de demostración", () => {
  assert.match(app, /Modo demostración/);
  assert.match(app, /Datos ficticios/);
  assert.match(app, /Recepción automática desde ARCA/);
  assert.match(app, /Pendiente de integración y pruebas/);
});


check("cada solución tiene una explicación propia, un recorrido y una vista visual", () => {
  const solutionStart = home.indexOf("const solutionWorkByTitle={");
  const solutionEnd = home.indexOf("\n };\n const solutionWork=groupKey==='soluciones'?solutionWorkByTitle[title]:null;", solutionStart);
  assert.ok(solutionStart >= 0 && solutionEnd > solutionStart, "Debe existir el catálogo de recorridos por solución.");
  const solutionCatalog = home.slice(solutionStart, solutionEnd);
  for (const name of [
    "ERP integral", "Finanzas y contabilidad", "Compras y proveedores", "Ventas y CRM",
    "Inventarios y logística", "Producción", "Recursos Humanos", "Impuestos ARCA",
    "Activos fijos y presupuestos", "NUBENTA Estudios", "NUBENTA IA", "Excel Inteligente",
    "Google Drive", "Factura electrónica", "Comprobantes inteligentes", "Conciliación bancaria",
    "Integraciones", "Ajuste por inflación", "Sueldos", "Gestor de tareas"
  ]) {
    assert.ok(solutionCatalog.includes("'" + name + "':{title:"), "Falta una explicación operativa para " + name + ".");
  }
  for (const name of [
    "Factura electrónica", "Comprobantes inteligentes", "Conciliación bancaria",
    "Integraciones", "Ajuste por inflación", "Sueldos", "Gestor de tareas"
  ]) {
    assert.ok(home.includes("'" + name + "':['"), "Falta el texto comercial de " + name + ".");
    assert.ok(solutionCatalog.includes("'" + name + "':{title:"), "Falta el recorrido de " + name + ".");
  }
  assert.match(home, /const proof=solutionMarketing\?solutionMarketing\.proof:solutionWork\?solutionWork\.steps/);
  assert.match(home, /const previewRows=solutionWork\?solutionWork\.steps/);
  assert.match(home, /const sectionPreviewHtml=/);
  assert.match(home, /class="section-preview-panel"/);
  assert.match(home, /nubenta-section-story-visuals/);
  assert.match(home, /Representación conceptual · No muestra datos operativos reales\./);
  assert.match(home, /\(solutionPhoto&&!isHelp/);
  assert.match(home, /solutionMarketing\?solutionMarketing\.visualTitle:headline/);
  assert.match(home, /solutionMarketing\?solutionMarketing\.visualText:desc/);
  const inlineScripts = [...home.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1])).map(match => match[2]).filter(source => source.trim());
  assert.equal(inlineScripts.length, 1);
  assert.doesNotThrow(() => new Function(inlineScripts[0]), "Todas las páginas deben poder renderizarse con JavaScript válido.");
});

check("los recursos tienen una navegación local clara, jerarquía coherente y contenidos separados", () => {
  assert.match(home, /const resourceNavigationHtml=\(\)=>/);
  assert.match(home, /class="resource-navigation-wrap"/);
  assert.match(home, /class="resource-navigation-tabs" aria-label="Navegación entre recursos"/);
  assert.match(home, /aria-current="page"/);
  for (const entry of [
    ["Centro de ayuda", "centro-de-ayuda"],
    ["Tutoriales de uso", "tutoriales-de-uso"],
    ["Capacitación", "capacitacion"],
    ["Guías contables y fiscales", "guias-contables-y-fiscales"],
    ["Actualidad empresarial", "actualidad-empresarial"],
    ["Preguntas frecuentes", "preguntas-frecuentes"]
  ]) {
    assert.ok(home.includes(entry[0]), "Debe aparecer " + entry[0] + " en el sistema de recursos.");
    assert.ok(home.includes('href="#' + entry[1] + '"') || home.includes("slug(label)"), "Debe existir una ruta clara para " + entry[0] + ".");
  }
  assert.match(home, /window\.scrollTo\(\{top:0,behavior:'smooth'\}\)/, "Al cambiar de recurso, la página debe comenzar desde arriba.");
  assert.match(home, /tutorialJourneyHtml\(\)\+resourceVideoSectionHtml\(\)/, "Tutoriales debe mostrar primero la orientación y luego su biblioteca.");
  assert.match(home, /accountingGuidesSectionHtml\(\)/, "Guías contables debe tener su biblioteca propia.");
  assert.match(home, /faqSectionHtml\(\)/, "Preguntas frecuentes debe tener su propia sección.");
  assert.match(home, /isDedicatedResource=isResource/, "Cada apartado de Recursos debe tener una composición propia, sin bloques genéricos repetidos.");
  assert.match(home, /isActuality\?resourceNewsSectionHtml\(\):isTraining\?academyAudienceSectionHtml\(\)\+resourceVideoSectionHtml\(\)\+academyNextStepHtml\(\):isTutorial\?tutorialJourneyHtml\(\)\+resourceVideoSectionHtml\(\)\+tutorialsFooterLinksHtml\(\):isGuides\?accountingGuidesSectionHtml\(\):isFAQ\?faqSectionHtml\(\):isHelp\?helpCenterContentHtml\(\):\x27\x27/);
  assert.match(home, /nubenta-resource-navigation-system/, "La navegación debe tener estilos propios.");
  assert.match(home, /@media\(max-width:820px\)\{\.resource-navigation-wrap/, "La navegación debe adaptarse a dispositivos móviles.");
  const guideStart = home.indexOf("const sources=[");
  const guideEnd = home.indexOf("const cards=sources.map", guideStart);
  assert.ok(guideStart >= 0 && guideEnd > guideStart);
  assert.equal((home.slice(guideStart, guideEnd).match(/\['(?:national|iibb|provincial|accounting)'/g) || []).length, 9, "La biblioteca fiscal debe contener nueve fuentes.");
  const faqStart = home.indexOf("const faqs=[");
  const faqEnd = home.indexOf("const categories=", faqStart);
  assert.ok(faqStart >= 0 && faqEnd > faqStart);
  assert.equal((home.slice(faqStart, faqEnd).match(/\['(?:trial|plans|data|tax)'/g) || []).length, 15, "La ayuda debe contener quince respuestas organizadas.");
  assert.match(home, /n===0\?'open '/, "La primera respuesta debe estar abierta como punto de partida.");
  const inlineScripts = [...home.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(match => !/\bsrc\s*=/.test(match[1]));
  assert.equal(inlineScripts.length, 1, "Debe existir un único bloque de JavaScript principal.");
  assert.doesNotThrow(() => new Function(inlineScripts[0][2]), "El renderizador de recursos debe ser JavaScript válido.");
});


check("Nosotros tiene una experiencia visual de marca con tablero BI, navegación horizontal y contenido honesto", () => {
  const aboutJs = fs.readFileSync(path.join(root, "nubenta-about-experience.js"), "utf8");
  const aboutCss = fs.readFileSync(path.join(root, "nubenta-about-experience.css"), "utf8");
  assert.ok(home.includes("nubenta-about-experience.js"));
  assert.ok(home.includes("nubenta-about-experience.css"));
  assert.ok(home.includes("nubenta-about-screen-mode"));
  assert.ok(home.includes("window.renderNubentaAboutExperience(title)"));
  for (const title of ["Quiénes somos", "Por qué elegir NUBENTA", "Empresas que eligen NUBENTA", "Contacto"])
    assert.ok(aboutJs.includes(title), "Falta el apartado " + title + ".");
  for (const token of ["about-bi-kpis", "about-bi-donut", "about-bi-bars", "about-bi-feature-grid",
    "data-about-prev", "data-about-next", "data-about-dot", "pointerup", "aria-live",
    "15 días", "sin tarjeta", "no representa resultados comerciales"]) {
    assert.ok(aboutJs.includes(token), "Falta el contenido o control visual " + token + ".");
  }
  for (const token of ["about-light-card:before", "about-bi-track", "body.light.nubenta-about-screen-mode",
    "@media(max-width:680px)", "prefers-reduced-motion:reduce"])
    assert.ok(aboutCss.includes(token), "Falta el estilo " + token + ".");
  assert.doesNotThrow(() => new Function(aboutJs), "El renderizador Nosotros debe tener JavaScript válido.");
});

check("La identidad visual global y el selector comercial por nicho están integrados", () => {
  const brandCss = fs.readFileSync(path.join(root, "nubenta-brand-system.css"), "utf8");
  assert.ok(home.includes("nubenta-brand-system.css"));
  for (const token of ["--nub-petrol", "--nub-blue", "--nub-cyan", "--nub-mint",
    ".home-niche-section", ".home-niche-tab[aria-pressed=true]", "prefers-reduced-motion:reduce"])
    assert.ok(brandCss.includes(token), "Falta el estilo de marca " + token + ".");
  for (const niche of ["comercio", "estudios", "industria", "agro", "construccion", "servicios"])
    assert.ok(home.includes(niche + ":"), "Falta el perfil comercial " + niche + ".");
  for (const token of ["data-niche", "data-niche-title", "data-niche-modules", "setNiche('comercio')",
    "Ver solución para comercio", "Probar gratis 15 días", "VISTA ILUSTRATIVA"])
    assert.ok(home.includes(token), "Falta el selector o mensaje comercial " + token + ".");

});


check("el menú de Soluciones presenta un mega menú por áreas con vista contextual y enlaces a cada solución", () => {
  for (const token of [
    "solutions-mega-layout", "solutions-mega-catalog", "solutions-mega-preview",
    "data-solution-preview", "data-solutions-preview-title", "Gestión del negocio",
    "Argentina y estudios", "Inteligencia y documentos", "Control y productividad",
    "Ver solución completa", "copyByTitle[name]"
  ]) assert.ok(home.includes(token), "Falta la experiencia de navegación " + token + ".");
  const brandCss = fs.readFileSync(path.join(root, "nubenta-brand-system.css"), "utf8");
  for (const token of [".solutions-mega-layout", ".solutions-mega-link:hover", ".solutions-mega-preview",
    "@media(max-width:820px)", "prefers-reduced-motion:reduce"])
    assert.ok(brandCss.includes(token), "Falta el estilo responsive del mega menú " + token + ".");
  assert.match(home, /function buildMenus\(\)[\s\S]*?solutionGroups/);
});


check("Recursos presenta las seis tarjetas desplegables a la izquierda y el contenido visual a la derecha", () => {
  const resourceJs = fs.readFileSync(path.join(root, "nubenta-resource-experience.js"), "utf8");
  const resourceCss = fs.readFileSync(path.join(root, "nubenta-resource-experience.css"), "utf8");
  for (const label of ["Centro de ayuda","Tutoriales de uso","Capacitación","Guías contables y fiscales","Actualidad empresarial","Preguntas frecuentes"])
    assert.ok(resourceJs.includes(label), "Falta la tarjeta lateral " + label + ".");
  for (const token of ["resource-side-navigation","resource-side-list","resource-side-card","resource-side-card-expanded","SECCIÓN SELECCIONADA","VER CONTENIDO","resource-bi-panel","resourceSlugs","aria-current"])
    assert.ok(resourceJs.includes(token), "Falta la estructura lateral " + token + ".");
  for (const token of [".resource-experience-layout{grid-template-columns:minmax(270px,.39fr) minmax(0,1fr)",".resource-side-navigation",".resource-side-card.is-active","@media(max-width:820px)"])
    assert.ok(resourceCss.includes(token), "Falta el diseño lateral responsive " + token + ".");
  assert.doesNotMatch(resourceJs, /resource-experience-tabs/);
  assert.doesNotMatch(resourceJs, /class="resource-light-card"/);
  assert.doesNotThrow(() => new Function(resourceJs), "El renderizador lateral debe compilar.");
});

check("cada solución tiene una ficha visual propia que explica tareas, alcance y resultados", () => {
  const solutionJs = fs.readFileSync(path.join(root, "nubenta-solution-experience.js"), "utf8");
  const solutionCss = fs.readFileSync(path.join(root, "nubenta-solution-experience.css"), "utf8");
  const navigationJs = fs.readFileSync(path.join(root, "nubenta-navigation.js"), "utf8");
  for (const slug of [
    "erp-integral","finanzas-y-contabilidad","compras-y-proveedores","ventas-y-crm",
    "inventarios-y-logistica","produccion","recursos-humanos","impuestos-arca",
    "activos-fijos-y-presupuestos","nubenta-estudios","nubenta-ia","excel-inteligente",
    "google-drive","factura-electronica","comprobantes-inteligentes","conciliacion-bancaria",
    "integraciones","ajuste-por-inflacion","sueldos-y-gestion-laboral","gestor-de-tareas"
  ]) assert.ok(solutionJs.includes('"'+slug+'":{'), "Falta el recorrido específico de " + slug + ".");
  for (const token of ["Qué podés resolver con esta solución","QUÉ VAS A ENCONTRAR","EL PROBLEMA QUE AYUDA A ORDENAR","IDEAL PARA","data-solution-tab","solution-workbench-display","VISTA ILUSTRATIVA"])
    assert.ok(solutionJs.includes(token), "Falta el bloque explicativo " + token + ".");
  assert.match(navigationJs, /location\.pathname\.indexOf\("\/soluciones\/"\)/);
  assert.match(navigationJs, /nubenta-solution-experience\.js/);
  assert.match(navigationJs, /nubenta-solution-experience\.css/);
  assert.match(solutionCss, /\.solution-workbench-shell\{display:grid/);
  assert.match(solutionCss, /@media\(max-width:540px\)/);
  assert.doesNotThrow(() => new Function(solutionJs), "La experiencia de soluciones debe compilar.");
  assert.match(solutionJs, /function initSolutionWorkbench\(\)/, "El explicador debe inicializarse después del recorrido visual.");
  assert.match(solutionJs, /main\.querySelector\("\.nbt-tour"\)/, "Debe reconocer el carrusel interactivo existente.");
  assert.match(solutionJs, /nbt-single-screen-mode/, "Debe liberar el modo de una sola pantalla para mostrar el explicador y el recorrido.");
  assert.match(solutionJs, /tour\.insertAdjacentElement\("beforebegin",section\)/, "El explicador debe aparecer antes de la demostración interactiva.");
  assert.match(solutionJs, /href="#recorrido-visual"/, "El acceso debe llevar al carrusel de demostración.");

  for (const fileName of ["factura-electronica.html","comprobantes-inteligentes.html","integraciones.html","ajuste-por-inflacion.html"]) {
    const page = fs.readFileSync(path.join(root,"soluciones",fileName),"utf8");
    assert.doesNotMatch(page, /Organizá este aspecto dentro del flujo de gestión de NUBENTA/);
    assert.doesNotMatch(page, /El objetivo es reducir tareas dispersas y que cada paso tenga un contexto fácil de consultar\./);
  }
});

check("cada recurso tiene su propia vista previa, propósito y recorrido", () => {
  const resourceJs = fs.readFileSync(path.join(root, "nubenta-resource-experience.js"), "utf8");
  const resourceCss = fs.readFileSync(path.join(root, "nubenta-resource-experience.css"), "utf8");
  for (const label of ["Centro de ayuda","Tutoriales de uso","Capacitación","Guías contables y fiscales","Actualidad empresarial","Preguntas frecuentes"])
    assert.ok(resourceJs.includes('"'+label+'":{'), "Falta la vista particular de " + label + ".");
  for (const token of ["previewTitle","previewText","benefitText","orbitTitle","mapTitle","flowTitle","resource-bi-preview-window","resource-bi-preview-benefit","v.items.map"])
    assert.ok(resourceJs.includes(token), "Falta la explicación visual de Recursos: " + token + ".");
  for (const token of [".resource-bi-preview-grid{",".resource-bi-preview-window{",".resource-bi-preview-benefit{","@media(max-width:820px)"])
    assert.ok(resourceCss.includes(token), "Falta el estilo de Recursos: " + token + ".");
  assert.doesNotThrow(() => new Function(resourceJs), "Las vistas de Recursos deben compilar.");
});



check("el motor central de cálculos valida entradas y ejecuta fórmulas trazables", () => {
  const engineSource = fs.readFileSync(path.join(root, "nubenta-calculation-engine.js"), "utf8");
  assert.doesNotThrow(() => new Function(engineSource), "El motor central debe compilar.");
  const context = { window: {} };
  vm.runInNewContext(engineSource, context, { filename: "nubenta-calculation-engine.js" });
  const engine = context.window.NUBENTA_CALC;
  assert.ok(engine, "La API del motor debe quedar disponible en window.NUBENTA_CALC.");
  assert.equal(engine.version, "1.0.0");

  const missing = engine.breakEven({ fixedCosts: "", variableCostPerUnit: 5000, sellingPricePerUnit: 10000 });
  assert.equal(missing.ok, false);
  assert.ok(missing.missingInputs.includes("Costos fijos"), "Los datos obligatorios vacíos no pueden transformarse en cero.");

  const breakEven = engine.breakEven({ fixedCosts: 1000000, variableCostPerUnit: 5000, sellingPricePerUnit: 10000, currency: "ARS" });
  assert.equal(breakEven.ok, true);
  assert.equal(breakEven.outputs.unitsAtBreakEven, 200);
  assert.equal(breakEven.outputs.revenueAtBreakEven, 2000000);
  assert.ok(breakEven.formulas.length >= 3, "El punto de equilibrio debe conservar las fórmulas aplicadas.");

  const project = engine.projectEvaluation({ initialInvestment: 1000, discountRatePercent: 10, cashFlows: [600, 600], currency: "ARS" });
  assert.equal(project.ok, true);
  assert.ok(Math.abs(project.outputs.netPresentValue - 41.3223140495868) < 0.0001);
  assert.ok(Math.abs(project.outputs.internalRateOfReturnPercent - 13.0662386) < 0.001);
  assert.ok(project.formulas.some(item => item.label.includes("VAN")));

  const depreciation = engine.straightLineDepreciation({ acquisitionCost: 120000, residualValue: 0, usefulLifeYears: 5 });
  assert.equal(depreciation.ok, true);
  assert.equal(depreciation.outputs.annualDepreciation, 24000);
  assert.equal(depreciation.outputs.monthlyDepreciation, 2000);
  assert.equal(depreciation.outputs.schedule.length, 5);
  assert.equal(depreciation.outputs.finalBookValue, 0);

  const loan = engine.loanAmortization({ principal: 100000, nominalAnnualRatePercent: 12, termMonths: 12, system: "french" });
  assert.equal(loan.ok, true);
  assert.equal(loan.outputs.schedule.length, 12);
  assert.equal(loan.outputs.schedule[11].closingBalance, 0);
  assert.ok(loan.outputs.totalInterest > 0);
  assert.ok(loan.outputs.totalPaid > 100000);

  const vat = engine.vatBalance({ vatDebit: 1000, vatCredit: 700, withholdings: 50, perceptions: 20 });
  assert.equal(vat.ok, true);
  assert.equal(vat.outputs.netBalance, 230);
  assert.equal(vat.outputs.amountToPay, 230);

  const stock = engine.inventoryMetrics({ quantity: 10, unitCost: 20, averageInventoryValue: 2000, costOfGoodsSold: 4000, periodDays: 365 });
  assert.equal(stock.ok, true);
  assert.equal(stock.outputs.currentStockValue, 200);
  assert.equal(stock.outputs.inventoryTurnover, 2);
  assert.equal(stock.outputs.daysOfInventoryCoverage, 182.5);

  const inflation = engine.inflationAdjustment({ historicalAmount: 1000, originIndex: 100, closingIndex: 125, sourceReferences: [{ label: "Índice verificado" }] });
  assert.equal(inflation.ok, true);
  assert.equal(inflation.outputs.adjustmentCoefficient, 1.25);
  assert.equal(inflation.outputs.adjustedAmount, 1250);

  const entry = engine.auditEntry(breakEven, { companyId: "empresa-demo", companyName: "Empresa de prueba", userId: "usuario-demo" });
  assert.equal(entry.engineVersion, engine.version);
  assert.equal(entry.companyId, "empresa-demo");
  assert.equal(entry.outputs.unitsAtBreakEven, 200);
  assert.equal(entry.formulas.length, breakEven.formulas.length);
});

check("la app conecta el motor central al Centro de cálculos y registra el historial por empresa", () => {
  const app = fs.readFileSync(appPath, "utf8");
  const engine = fs.readFileSync(path.join(root, "nubenta-calculation-engine.js"), "utf8");
  assert.ok(app.includes("nubenta-calculation-engine.js?v=20270101-core-2"));
  assert.ok(app.includes("['Centro de cálculos','∑'"), "Falta el módulo Centro de cálculos.");
  assert.ok(app.includes("items:[0,4,5,7,33]"));
  assert.ok(app.includes(",calculationCenter]"));
  for (const token of [
    "window.NUBENTA_CALC.breakEven",
    "window.NUBENTA_CALC.projectEvaluation",
    "window.NUBENTA_CALC.straightLineDepreciation",
    "window.NUBENTA_CALC.loanAmortization",
    "window.NUBENTA_CALC.vatBalance",
    "window.NUBENTA_CALC.financialSnapshot",
    "window.NUBENTA_CALC.inventoryMetrics",
    "window.NUBENTA_CALC.inflationAdjustment",
    "calcInventoryMetrics",
    "calcInflationAdjustment",
    "Análisis de inventario",
    "Actualización por índices",
    "saveCalculationRun(calculation)",
    "calculation_history",
    "exportCalculationHistory",
    "clearCalculationHistory",
    "calculationTrace(calculation)"
  ]) assert.ok(app.includes(token), "La app no integra el motor en: " + token);
  for (const name of ["breakEven","projectEvaluation","straightLineDepreciation","loanAmortization","vatBalance","inventoryMetrics","inflationAdjustment"])
    assert.ok(engine.includes("function " + name + "("), "El motor debe incluir " + name + ".");
});

process.stdout.write("\nResultado: " + (process.exitCode ? "hay pruebas fallidas." : "todas las pruebas pasaron.") + "\n");
