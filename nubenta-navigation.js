
(function(){
  try {
    if (!document.querySelector('link[data-nubenta-motion]')) {
      const link=document.createElement('link');
      link.rel='stylesheet';
      link.href=new URL('nubenta-motion.css?v=20261230-fullpage-1',document.currentScript.src).href;
      link.dataset.nubentaMotion='true';
      document.head.appendChild(link);
    }
    if (!document.querySelector('link[data-nubenta-tour-css]')) {
      const tourCss=document.createElement('link');
      tourCss.rel='stylesheet';
      tourCss.href=new URL('nubenta-product-tour.css?v=20270101-electric-blue-1',document.currentScript.src).href;
      tourCss.dataset.nubentaTourCss='true';
      document.head.appendChild(tourCss);
    }
    if (!document.querySelector('script[data-nubenta-tour-js]')) {
      const tourJs=document.createElement('script');
      tourJs.src=new URL('nubenta-product-tour.js?v=20261231-premium-interactive-1',document.currentScript.src).href;
      tourJs.dataset.nubentaTourJs='true';
      tourJs.async=false;
      document.head.appendChild(tourJs);
    }
    if (location.pathname.indexOf("/soluciones/") !== -1) {
      if (!document.querySelector('link[data-nubenta-solution-css]')) {
        const solutionCss=document.createElement('link');
        solutionCss.rel='stylesheet';
        solutionCss.href=new URL('nubenta-solution-experience.css?v=20270101-solution-catalog-2',document.currentScript.src).href;
        solutionCss.dataset.nubentaSolutionCss='true';
        document.head.appendChild(solutionCss);
      }
      if (!document.querySelector('script[data-nubenta-solution-js]')) {
        const solutionJs=document.createElement('script');
        solutionJs.src=new URL('nubenta-solution-experience.js?v=20270101-solution-catalog-2',document.currentScript.src).href;
        solutionJs.dataset.nubentaSolutionJs='true';
        solutionJs.async=false;
        document.head.appendChild(solutionJs);
      }
    }
  } catch (_) {}
})();

(function(){
 const groups={
  soluciones:[
   ["ERP integral","Gestión conectada para tu empresa.","erp-integral.html"],
   ["Finanzas y contabilidad","Registros, caja, bancos e indicadores.","finanzas-y-contabilidad.html"],
   ["Compras y proveedores","Pedidos, recepciones y pagos.","compras-y-proveedores.html"],
   ["Ventas y CRM","Clientes, oportunidades y cobranzas.","ventas-y-crm.html"],
   ["Inventarios y logística","Stock, depósitos y entregas.","inventarios-y-logistica.html"],
   ["Producción","Órdenes, materiales y costos.","produccion.html"],
   ["Recursos Humanos","Legajos y gestión laboral.","recursos-humanos.html"],
   ["Impuestos ARCA","Control fiscal argentino.","impuestos-arca.html"],
   ["Activos fijos y presupuestos","Bienes y control presupuestario.","activos-fijos-y-presupuestos.html"],
   ["NUBENTA Estudios","Gestión para estudios contables.","nubenta-estudios.html"],
   ["NUBENTA IA","Asistencia contextual.","nubenta-ia.html"],
   ["Excel Inteligente","Importación y exportación de planillas.","excel-inteligente.html"],
   ["Google Drive","Conexión opcional de documentos.","google-drive.html"],
   ["Factura electrónica","Comprobantes y datos fiscales para ventas.","factura-electronica.html"],
   ["Comprobantes inteligentes","Organización asistida de facturas y documentos.","comprobantes-inteligentes.html"],
   ["Conciliación bancaria","Comparación de extractos y movimientos internos.","conciliacion-bancaria.html"],
   ["Integraciones","Conectá datos y archivos de tu empresa.","integraciones.html"],
   ["Ajuste por inflación","Análisis contable por período y fuente.","ajuste-por-inflacion.html"],
   ["Sueldos","Legajos, novedades y hoja de ruta de liquidación.","sueldos-y-gestion-laboral.html"],
   ["Gestor de tareas","Pendientes, responsables y vencimientos.","gestor-de-tareas.html"]
  ],
  industrias:[
   ["Comercio minorista","Ventas, compras, caja e inventarios.","comercio-minorista"],
   ["Manufactura e industria","Materiales, fabricación y costos.","manufactura"],
   ["Agroindustria","Operaciones y costos del sector.","agroindustria"],
   ["Construcción y proyectos","Presupuestos y seguimiento de obras.","construccion"],
   ["Distribuidores y mayoristas","Pedidos, depósitos y logística.","distribucion"],
   ["Droguerías y laboratorios","Lotes, vencimientos y trazabilidad.","laboratorios"],
   ["Hotelería y turismo","Operación, reservas e ingresos.","hoteleria"],
   ["Empresas de servicios","Clientes, proyectos y rentabilidad.","servicios"],
   ["Estudios contables","Cartera, obligaciones e informes.","estudios-contables"],
   ["Corporaciones y PyMEs","Procesos y datos consolidados.","pymes"],
   ["Educación y formación","Administración de instituciones.","educacion"]
  ],
  recursos:[
   ["Centro de ayuda","Orientación para comenzar.","centro-ayuda"],
   ["Tutoriales de uso","Recorridos prácticos paso a paso.","tutoriales"],
   ["Capacitación","Formación para tu equipo.","capacitacion"],
   ["Guías contables y fiscales","Temas argentinos y fuentes oficiales.","guias"],
   ["Actualidad empresarial","Novedades con contexto y fuentes.","actualidad"],
   ["Preguntas frecuentes","Prueba, planes y funcionamiento.","preguntas"]
  ],
  nosotros:[
   ["Quiénes somos","La visión de NUBENTA.","quienes-somos"],
   ["Por qué elegir NUBENTA","Gestión modular y conectada.","por-que"],
   ["Empresas que eligen NUBENTA","Una propuesta para pymes y estudios.","empresas"],
   ["Contacto","Hablemos sobre tu empresa.","contacto"]
  ]
 };
 const nav=document.getElementById("mainNav");
 if(!nav)return;
 function slugifyNubenta(value){return String(value).toLocaleLowerCase("es-AR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
 Object.keys(groups).forEach(function(key){
  const box=document.getElementById("menu-"+key); if(!box)return;
  box.innerHTML=groups[key].map(function(item){
   const href=key==="soluciones"?item[2]:"../index.html#"+slugifyNubenta(item[0]);
   return '<a class="drop-item" role="menuitem" href="'+href+'"><span class="drop-icon" aria-hidden="true">◈</span><span class="drop-text"><strong>'+item[0]+'</strong><small>'+item[1]+'</small></span></a>';
  }).join("");
 });
 function closeMenus(){document.querySelectorAll(".nav-group").forEach(function(g){g.classList.remove("open");const b=g.querySelector(".nav-trigger");if(b)b.setAttribute("aria-expanded","false");});}
 document.querySelectorAll(".nav-trigger").forEach(function(btn){btn.addEventListener("click",function(e){e.stopPropagation();const group=btn.closest(".nav-group"),open=group.classList.contains("open");closeMenus();if(!open){group.classList.add("open");btn.setAttribute("aria-expanded","true");}});});
 document.addEventListener("click",closeMenus);
 const toggle=document.getElementById("mobileToggle");
 if(toggle)toggle.addEventListener("click",function(){const opened=nav.classList.toggle("mobile-open");toggle.setAttribute("aria-expanded",String(opened));toggle.textContent=opened?"✕":"☰";});
 const theme=document.getElementById("landingThemeBtn");
 function applyTheme(dark,persist){
  const body=document.body;
  body.classList.toggle("dark-theme",dark);
  body.classList.toggle("light",!dark);
  document.documentElement.dataset.nubentaTheme=dark?"dark":"light";
  document.documentElement.style.colorScheme=dark?"dark":"light";
  const themeColor=document.querySelector('meta[name="theme-color"]');
  if(themeColor)themeColor.setAttribute("content",dark?"#0b1723":"#f7fbfc");
  if(theme){
    theme.textContent=dark?"☀ Tema claro":"☾ Tema oscuro";
    theme.setAttribute("aria-label",dark?"Cambiar a tema claro":"Cambiar a tema oscuro");
    theme.setAttribute("aria-pressed",String(dark));
  }
  if(persist){try{localStorage.setItem("nubenta_theme_v2",dark?"dark":"light");}catch(e){}}
}
 let dark=false;try{dark=localStorage.getItem("nubenta_theme_v2")==="dark";}catch(e){}
 applyTheme(dark,false);
 if(theme)theme.addEventListener("click",function(){applyTheme(!document.body.classList.contains("dark-theme"),true);});
})();
