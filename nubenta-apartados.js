(function(){
  "use strict";
  const pages = {
    "erp-integral": {
      title:"ERP integral", kicker:"PANEL GENERAL", subtitle:"Una vista de toda la operación",
      description:"Reuní en un mismo lugar la actividad de compras, ventas, inventario, finanzas y administración. El tablero ayuda a detectar pendientes y consultar cómo se relacionan las áreas.",
      tasks:["Revisar el resumen operativo y financiero.","Consultar compras, ventas y movimientos de stock.","Abrir los pendientes de cada área y seguir su estado."],
      result:"Una visión más completa de la operación, con información ordenada por área y empresa.",
      side:["Resumen","Compras","Ventas","Inventario","Finanzas","Reportes"],active:"Resumen",
      kpis:[["VENTAS DEL MES","$ 8.450.000","+12,4%"],["COMPRAS","$ 3.180.000","18 órdenes"],["STOCK VALORIZADO","$ 6.720.000","4 depósitos"],["PENDIENTES","23","Por revisar"]],
      section:"Actividad de la empresa",columns:["ÁREA","MOVIMIENTO","ESTADO","PERÍODO"],rows:[["Ventas","Pedidos confirmados","En seguimiento","Hoy"],["Compras","Órdenes abiertas","Pendiente","Hoy"],["Inventario","Transferencia entre depósitos","Registrada","Ayer"],["Finanzas","Conciliación bancaria","Para revisar","Esta semana"]],
      note:"Vista conceptual del ERP. Los importes y movimientos son ficticios; la conexión efectiva entre módulos depende de su implementación y configuración."
    },
    "finanzas-y-contabilidad": {
      title:"Finanzas y contabilidad",kicker:"GESTIÓN FINANCIERA",subtitle:"Caja, bancos y resultados en una sola vista",
      description:"Registrá y consultá movimientos, controlá saldos de caja y bancos, prepará conciliaciones y analizá ingresos, egresos e indicadores de tu empresa.",
      tasks:["Seleccionar la empresa y el período de trabajo.","Registrar o importar movimientos y clasificarlos por cuenta.","Revisar diferencias de conciliación y consultar reportes."],
      result:"Saldos, movimientos y reportes ordenados para revisar la situación financiera con más claridad.",
      side:["Resumen","Caja y bancos","Movimientos","Asientos","Conciliación","Reportes"],active:"Resumen",
      kpis:[["SALDO EN CAJA","$ 845.000","Ejemplo"],["SALDO BANCARIO","$ 4.280.000","Ejemplo"],["INGRESOS","$ 8.450.000","Período"],["EGRESOS","$ 5.120.000","Período"]],
      section:"Últimos movimientos",columns:["FECHA","CONCEPTO","CUENTA","IMPORTE"],rows:[["30/12","Cobro cliente","Banco Nación","+ $ 450.000"],["29/12","Pago proveedor","Banco Galicia","− $ 182.000"],["29/12","Gastos operativos","Caja","− $ 74.500"],["28/12","Venta mostrador","Banco Nación","+ $ 215.000"]],
      note:"Demostración contable con datos inventados. Los asientos, saldos y reportes reales requieren plan de cuentas, reglas y revisión profesional."
    },
    "compras-y-proveedores": {
      title:"Compras y proveedores",kicker:"CIRCUITO DE COMPRAS",subtitle:"Del pedido a la recepción y el pago",
      description:"Centralizá proveedores, solicitudes y órdenes de compra. Seguí lo que se pidió, lo que llegó y los comprobantes u obligaciones que quedan pendientes.",
      tasks:["Consultar o registrar un proveedor y sus condiciones.","Crear una solicitud y convertirla en orden de compra.","Registrar la recepción y revisar comprobantes y vencimientos."],
      result:"Cada compra conserva su historial: proveedor, pedido, recepción, documentación y situación de pago.",
      side:["Resumen","Proveedores","Solicitudes","Órdenes","Recepciones","Cuentas por pagar"],active:"Órdenes",
      kpis:[["ÓRDENES ABIERTAS","18","Ejemplo"],["PENDIENTES DE RECEPCIÓN","6","Ejemplo"],["A PAGAR","$ 2.340.000","Ejemplo"],["PROVEEDORES","42","Registrados"]],
      section:"Órdenes de compra",columns:["ORDEN","PROVEEDOR","ENTREGA","ESTADO"],rows:[["OC-0084","Distribuidora Centro","02/01/2027","Aprobada"],["OC-0083","Insumos del Sur","30/12/2026","Recepción parcial"],["OC-0082","Papeles Córdoba","29/12/2026","Pendiente"],["OC-0081","Servicios Norte","27/12/2026","Recibida"]],
      note:"Órdenes, importes y proveedores ficticios. La aprobación y el enlace con inventario o contabilidad requieren configuración de los módulos correspondientes."
    },
    "ventas-y-crm": {
      title:"Ventas y CRM",kicker:"GESTIÓN COMERCIAL",subtitle:"Clientes, oportunidades y cobranzas",
      description:"Organizá los datos de tus clientes, prepará presupuestos, seguí oportunidades y pedidos y consultá las cuentas por cobrar para dar continuidad a cada venta.",
      tasks:["Crear o buscar la ficha del cliente y su historial.","Preparar un presupuesto y registrar su seguimiento.","Continuar con el pedido, la entrega y el estado de cobranza."],
      result:"Un recorrido comercial trazable desde el primer contacto hasta el cobro.",
      side:["Resumen","Clientes","Oportunidades","Presupuestos","Pedidos","Cobranzas"],active:"Oportunidades",
      kpis:[["OPORTUNIDADES","36","En curso"],["PRESUPUESTOS","14","Por responder"],["PEDIDOS DEL MES","58","Ejemplo"],["A COBRAR","$ 1.860.000","Ejemplo"]],
      section:"Seguimiento comercial",columns:["CLIENTE","OPORTUNIDAD","VALOR","ETAPA"],rows:[["Comercial Andina","Renovación anual","$ 850.000","Propuesta"],["Estudio Roca","Servicio mensual","$ 320.000","Negociación"],["Mercado Centro","Pedido mayorista","$ 690.000","Confirmada"],["Taller Norte","Nuevo cliente","$ 180.000","Contacto"]],
      note:"Clientes y operaciones de ejemplo. La facturación electrónica, los envíos y las comunicaciones automáticas necesitan integraciones específicas habilitadas."
    },
    "inventarios-y-logistica": {
      title:"Inventarios y logística",kicker:"CONTROL DE EXISTENCIAS",subtitle:"Stock visible por producto y depósito",
      description:"Consultá productos, cantidades y ubicaciones. Registrá entradas, salidas y transferencias para que compras, ventas y depósito trabajen con la misma información.",
      tasks:["Buscar un producto por código o descripción.","Consultar disponibilidad y ubicación por depósito.","Registrar un movimiento y revisar el historial."],
      result:"Existencias y movimientos mejor organizados para preparar compras, ventas y entregas.",
      side:["Resumen","Productos","Existencias","Depósitos","Movimientos","Transferencias"],active:"Existencias",
      kpis:[["SKU ACTIVOS","1.284","Ejemplo"],["UNIDADES EN STOCK","8.640","Ejemplo"],["STOCK BAJO","12","A revisar"],["DEPÓSITOS","4","Configurados"]],
      section:"Existencias por producto",columns:["CÓDIGO","PRODUCTO","DEPÓSITO","DISPONIBLE"],rows:[["PR-104","Resma A4","Central","240 u."],["PR-208","Tóner negro","Norte","18 u."],["PR-331","Caja archivo","Central","75 u."],["PR-417","Etiqueta térmica","Sur","9 u."]],
      note:"Catálogo y cantidades ficticios. La trazabilidad, actualización automática y reservas de stock dependen de los movimientos y módulos habilitados."
    },
    "produccion": {
      title:"Producción",kicker:"PLANIFICACIÓN PRODUCTIVA",subtitle:"Órdenes, materiales y avance de fabricación",
      description:"Organizá órdenes de fabricación, consultá materiales requeridos y seguí consumos y avances. Relacioná la producción con inventario y costos según el circuito configurado.",
      tasks:["Definir el producto, la cantidad y la fecha objetivo.","Revisar materiales y disponibilidad antes de liberar la orden.","Registrar avances, consumos y producto terminado."],
      result:"Órdenes y consumos documentados para conocer el avance y revisar desvíos.",
      side:["Resumen","Órdenes","Productos","Materiales","Consumos","Costos"],active:"Órdenes",
      kpis:[["ÓRDENES ACTIVAS","12","Ejemplo"],["EN PRODUCCIÓN","5","En proceso"],["A INICIAR","4","Planificadas"],["TERMINADAS","23","Este período"]],
      section:"Órdenes de fabricación",columns:["ORDEN","PRODUCTO","CANTIDAD","AVANCE"],rows:[["OF-0248","Mueble línea N","40 u.","65%"],["OF-0247","Estante modular","25 u.","40%"],["OF-0246","Mesa de trabajo","18 u.","100%"],["OF-0245","Panel soporte","60 u.","Por iniciar"]],
      note:"Órdenes, cantidades y porcentajes ficticios. La planificación avanzada, costos y actualización automática dependen de la configuración productiva."
    },
    "recursos-humanos": {
      title:"Recursos Humanos",kicker:"GESTIÓN DEL EQUIPO",subtitle:"Personas, novedades y asistencia organizadas",
      description:"Mantené legajos y datos del equipo en un espacio ordenado. Consultá novedades, asistencias, licencias y documentación para acompañar la administración de personas.",
      tasks:["Buscar o crear el legajo de una persona.","Registrar una novedad, ausencia o solicitud de licencia.","Consultar el calendario y los reportes del período."],
      result:"Información laboral centralizada para facilitar el seguimiento administrativo del equipo.",
      side:["Resumen","Legajos","Asistencia","Licencias","Novedades","Reportes"],active:"Legajos",
      kpis:[["PERSONAS","48","Ejemplo"],["PRESENTES HOY","43","Ejemplo"],["LICENCIAS ACTIVAS","3","Ejemplo"],["NOVEDADES","7","A revisar"]],
      section:"Novedades del equipo",columns:["PERSONA","NOVEDAD","FECHA","ESTADO"],rows:[["Lucía Pérez","Solicitud de licencia","02/01/2027","Pendiente"],["Marcos Díaz","Actualización de legajo","30/12/2026","Registrada"],["Ana Torres","Ausencia justificada","29/12/2026","Revisada"],["Pablo Ruiz","Cambio de turno","28/12/2026","Pendiente"]],
      note:"Personas y novedades ficticias. Liquidación de haberes, presentaciones laborales e integraciones externas requieren configuración y validación específica."
    },
    "impuestos-arca": {
      title:"Impuestos ARCA",kicker:"GESTIÓN FISCAL ARGENTINA",subtitle:"Comprobantes y obligaciones con contexto",
      description:"Organizá comprobantes y papeles de trabajo para revisar IVA, Ingresos Brutos y Convenio Multilateral. Identificá período, jurisdicción, actividad y fuente antes de aplicar cada criterio.",
      tasks:["Elegir empresa, impuesto y período fiscal.","Reunir comprobantes y revisar datos de base imponible.","Consultar observaciones, retenciones y referencias normativas vigentes."],
      result:"Papeles de trabajo y documentación fiscal ordenados para la revisión del profesional responsable.",
      side:["Resumen","Comprobantes","IVA","Ingresos Brutos","Convenio M.","Vencimientos"],active:"IVA",
      kpis:[["COMPROBANTES","286","Período demo"],["IVA DÉBITO","$ 1.240.000","Ejemplo"],["IVA CRÉDITO","$ 785.000","Ejemplo"],["A REVISAR","8","Observaciones"]],
      section:"Control fiscal del período",columns:["CONTROL","PERÍODO","REFERENCIA","ESTADO"],rows:[["Comprobantes recibidos","12/2026","286 registros","Revisar"],["IVA débito fiscal","12/2026","Según comprobantes","Ejemplo"],["Retenciones","12/2026","Percepciones y retenciones","Pendiente"],["Ingresos Brutos","12/2026","Jurisdicción local","Configurar"]],
      note:"Datos y cálculos ilustrativos, no son una liquidación fiscal. La normativa debe verificarse por jurisdicción y período; la presentación ante ARCA u organismos no se presume habilitada."
    },
    "activos-fijos-y-presupuestos": {
      title:"Activos fijos y presupuestos",kicker:"PATRIMONIO Y PLANIFICACIÓN",subtitle:"Bienes, depreciación y presupuesto",
      description:"Registrá los bienes de uso, sus altas y bajas y los parámetros de depreciación. Compará el presupuesto previsto con los importes ejecutados para revisar desvíos.",
      tasks:["Dar de alta un activo con fecha, costo y categoría.","Definir vida útil y método de depreciación para su revisión.","Cargar presupuesto y comparar ejecución contra lo previsto."],
      result:"Un registro ordenado de activos y una lectura más clara del presupuesto y sus desvíos.",
      side:["Resumen","Activos","Depreciación","Presupuestos","Ejecución","Reportes"],active:"Activos",
      kpis:[["ACTIVOS REGISTRADOS","126","Ejemplo"],["VALOR DE ORIGEN","$ 28,4 M","Ejemplo"],["DEP. DEL PERÍODO","$ 420.000","Ejemplo"],["PRESUPUESTO EJECUTADO","68%","Ejemplo"]],
      section:"Registro de bienes de uso",columns:["CÓDIGO","ACTIVO","ALTA","ESTADO"],rows:[["AF-001","Servidor central","15/03/2024","En uso"],["AF-014","Camioneta utilitaria","02/08/2023","En uso"],["AF-023","Equipo de oficina","12/01/2025","En uso"],["AF-031","Impresora industrial","20/06/2022","Revisión"]],
      note:"Valores y bienes ficticios. La depreciación debe configurarse según las políticas contables y fiscales aplicables y validarse por el responsable profesional."
    },
    "activos-y-presupuestos": {
      title:"Activos fijos y presupuestos",kicker:"PATRIMONIO Y PLANIFICACIÓN",subtitle:"Bienes, depreciación y presupuesto",
      description:"Registrá los bienes de uso, sus altas y bajas y los parámetros de depreciación. Compará el presupuesto previsto con los importes ejecutados para revisar desvíos.",
      tasks:["Dar de alta un activo con fecha, costo y categoría.","Definir vida útil y método de depreciación para su revisión.","Cargar presupuesto y comparar ejecución contra lo previsto."],
      result:"Un registro ordenado de activos y una lectura más clara del presupuesto y sus desvíos.",
      side:["Resumen","Activos","Depreciación","Presupuestos","Ejecución","Reportes"],active:"Activos",
      kpis:[["ACTIVOS REGISTRADOS","126","Ejemplo"],["VALOR DE ORIGEN","$ 28,4 M","Ejemplo"],["DEP. DEL PERÍODO","$ 420.000","Ejemplo"],["PRESUPUESTO EJECUTADO","68%","Ejemplo"]],
      section:"Registro de bienes de uso",columns:["CÓDIGO","ACTIVO","ALTA","ESTADO"],rows:[["AF-001","Servidor central","15/03/2024","En uso"],["AF-014","Camioneta utilitaria","02/08/2023","En uso"],["AF-023","Equipo de oficina","12/01/2025","En uso"],["AF-031","Impresora industrial","20/06/2022","Revisión"]],
      note:"Valores y bienes ficticios. La depreciación debe configurarse según las políticas contables y fiscales aplicables y validarse por el responsable profesional."
    },
    "excel-inteligente": {
      title:"Excel Inteligente",kicker:"IMPORTACIÓN Y EXPORTACIÓN",subtitle:"Tus planillas, listas para trabajar en NUBENTA",
      description:"Importá archivos Excel o CSV, elegí empresa y módulo, relacioná columnas y revisá una vista previa. Confirmá la carga recién después de validar registros y observaciones.",
      tasks:["Seleccionar un archivo .xlsx, .xls o .csv y la hoja correspondiente.","Relacionar las columnas del archivo con los campos del módulo.","Revisar errores y duplicados, confirmar y consultar el historial."],
      result:"Datos incorporados con validaciones previas, trazabilidad de la importación y opción de exportar.",
      side:["Importar archivo","Seleccionar hoja","Relacionar columnas","Validar datos","Historial","Exportar"],active:"Relacionar columnas",
      kpis:[["ARCHIVO","ventas_dic.xlsx","Seleccionado"],["HOJA","Movimientos","Elegida"],["REGISTROS","248","Vista previa"],["OBSERVACIONES","3","Revisar"]],
      section:"Vista previa de importación",columns:["COLUMNA EXCEL","CAMPO NUBENTA","MUESTRA","VALIDACIÓN"],rows:[["Fecha","Fecha del movimiento","30/12/2026","Correcto"],["Detalle","Descripción","Venta mostrador","Correcto"],["Importe","Importe","125000,00","Correcto"],["Cuenta","Cuenta contable","Ventas","Revisar"]],
      note:"Vista ilustrativa del asistente. La importación real debe validar formato, permisos, duplicados y reglas de cada módulo antes de confirmar."
    },
    "google-drive": {
      title:"Google Drive",kicker:"DOCUMENTACIÓN CONECTADA",subtitle:"Elegí archivos y mantené los documentos organizados",
      description:"Con una conexión autorizada, seleccioná documentos de Drive para trabajar con ellos y guardá exportaciones o archivos en carpetas elegidas por tu organización.",
      tasks:["Autorizar la conexión de Google con los permisos solicitados.","Elegir una carpeta o archivo disponible para tu usuario.","Importar el documento al flujo correspondiente o guardar una exportación."],
      result:"Documentación más fácil de localizar y compartir dentro de los permisos autorizados.",
      side:["Conexión","Mis carpetas","Archivos","Importaciones","Exportaciones","Actividad"],active:"Mis carpetas",
      kpis:[["CONEXIÓN","Opcional","Requiere OAuth"],["CARPETAS","12","Ejemplo"],["ARCHIVOS","84","Ejemplo"],["ÚLTIMA ACTIVIDAD","—","Demostración"]],
      section:"Archivos seleccionados",columns:["NOMBRE","TIPO","UBICACIÓN","ACCIÓN"],rows:[["Ventas diciembre.xlsx","Excel","Administración","Seleccionar"],["Facturas recibidas.pdf","PDF","Impuestos","Seleccionar"],["Presupuesto 2027.xlsx","Excel","Finanzas","Seleccionar"],["Proveedores.csv","CSV","Compras","Seleccionar"]],
      note:"Pantalla ilustrativa. La conexión no está activa por defecto: requiere credenciales OAuth, autorización de Google y configuración técnica segura."
    },
    "nubenta-estudios": {
      title:"NUBENTA Estudios",kicker:"GESTIÓN MULTIEMPRESA",subtitle:"La cartera de clientes, organizada por empresa",
      description:"Administrá la información de las empresas que acompaña tu estudio. Consultá documentación, tareas y vencimientos con separación de datos y permisos por cliente.",
      tasks:["Agregar una empresa cliente y asignar responsables.","Consultar vencimientos, consultas y tareas por período.","Abrir la ficha de una empresa para revisar documentos y seguimiento."],
      result:"Una vista de cartera que ayuda a priorizar el trabajo y mantener cada empresa organizada.",
      side:["Cartera","Empresas","Vencimientos","Tareas","Documentos","Informes"],active:"Cartera",
      kpis:[["EMPRESAS CLIENTE","38","Ejemplo"],["VENCIMIENTOS","12","Próximos"],["TAREAS ABIERTAS","24","Ejemplo"],["DOCUMENTOS","316","Ejemplo"]],
      section:"Seguimiento de la cartera",columns:["EMPRESA","RESPONSABLE","PRÓXIMO VTO.","ESTADO"],rows:[["Comercial Andina","María G.","05/01/2027","En preparación"],["Servicios Centro","Lucía P.","06/01/2027","Pendiente"],["Taller Norte","Juan R.","08/01/2027","Revisión"],["Distribuidora Sur","Ana T.","10/01/2027","Al día"]],
      note:"Cartera y vencimientos ficticios. El aislamiento entre empresas y la gestión de permisos deben verificarse con usuarios reales antes de usar información de clientes."
    },
    "nubenta-ia": {
      title:"NUBENTA IA",kicker:"ASISTENCIA PARA LA GESTIÓN",subtitle:"Preguntá por tus datos y recibí una orientación contextual",
      description:"Un asistente pensado para ayudar a interpretar información de la empresa, resumir variaciones y orientar al usuario hacia los movimientos que conviene revisar.",
      tasks:["Elegir la empresa, el módulo y el período a consultar.","Escribir una pregunta concreta sobre la información disponible.","Revisar la respuesta y abrir los registros que sirven de respaldo."],
      result:"Una primera orientación para encontrar información y saber qué conviene analizar, sin reemplazar la revisión profesional.",
      side:["Asistente","Análisis","Consultas","Historial","Fuentes","Configuración"],active:"Asistente",
      kpis:[["CONTEXTO","Finanzas","Demo"],["PERÍODO","Diciembre 2026","Ejemplo"],["REGISTROS","128","Muestra"],["RESPUESTA","Orientativa","No vinculante"]],
      section:"Consulta de ejemplo",columns:["CONSULTA","FUENTE DE DATOS","LECTURA","ESTADO"],rows:[["¿Qué gastos variaron?","Egresos del período","Comparación mensual","Ejemplo"],["¿Qué pagos vencen?","Cuentas por pagar","Vencimientos próximos","Ejemplo"],["¿Cómo viene la caja?","Caja y bancos","Saldo y movimientos","Ejemplo"],["¿Qué revisar primero?","Indicadores","Variaciones destacadas","Ejemplo"]],
      note:"Demostración conceptual con respuestas de muestra. La IA generativa conectada a datos privados requiere un servicio seguro en servidor, permisos y trazabilidad."
    }
  };

  function esc(value){return String(value).replace(/[&<>"']/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]});}
  function build(data){
    const side=data.side.map(function(label){return '<div class="nb-shot-nav '+(label===data.active?'is-active':'')+'"><i></i><span>'+esc(label)+'</span></div>'}).join("");
    const kpis=data.kpis.map(function(k,index){return '<div class="nb-shot-kpi"><span>'+esc(k[0])+'</span><strong>'+esc(k[1])+'</strong><small>'+esc(k[2])+'</small></div>'}).join("");
    const heads=data.columns.map(function(col){return '<th>'+esc(col)+'</th>'}).join("");
    const rows=data.rows.map(function(row){return '<tr>'+row.map(function(cell,index){return '<td>'+(index===row.length-1?'<span class="nb-shot-status">'+esc(cell)+'</span>':esc(cell))+'</td>'}).join("")+'</tr>'}).join("");
    const steps=data.tasks.map(function(task,index){return '<li><span>0'+(index+1)+'</span><div>'+esc(task)+'</div></li>'}).join("");
    return '<section class="nb-work-preview" aria-label="Vista ilustrativa de '+esc(data.title)+'">'+
      '<div class="nb-work-intro"><div class="nb-work-copy"><div class="nb-work-kicker">ASÍ SE TRABAJA EN NUBENTA · '+esc(data.kicker)+'</div><h2>'+esc(data.subtitle)+'</h2><p>'+esc(data.description)+'</p><h3>Cómo se usa este apartado</h3><ol class="nb-work-steps">'+steps+'</ol><div class="nb-work-outcome"><b>Qué obtenés</b><span>'+esc(data.result)+'</span></div></div>'+
      '<div class="nb-work-shot-wrap"><div class="nb-work-shot"><div class="nb-shot-topbar"><div class="nb-shot-brand"><span class="nb-shot-logo">N</span><b>NUBENTA</b><small>ESPACIO DE TRABAJO</small></div><div class="nb-shot-user"><span>Empresa de ejemplo</span><b>EG</b></div></div><div class="nb-shot-body"><aside class="nb-shot-sidebar"><div class="nb-shot-side-caption">MENÚ PRINCIPAL</div>'+side+'</aside><div class="nb-shot-content"><div class="nb-shot-toolbar"><div><small>'+esc(data.kicker)+'</small><strong>'+esc(data.title)+'</strong></div><span class="nb-shot-period">PERÍODO · DICIEMBRE 2026</span></div><div class="nb-shot-kpis">'+kpis+'</div><div class="nb-shot-data-panel"><div class="nb-shot-panel-head"><b>'+esc(data.section)+'</b><span>DATOS DE MUESTRA</span></div><div class="nb-shot-table-scroll"><table><thead><tr>'+heads+'</tr></thead><tbody>'+rows+'</tbody></table></div></div><div class="nb-shot-foot"><span><i></i> Vista de demostración</span><span>Datos ficticios · No operativos</span></div></div></div></div><div class="nb-shot-caption"><span>VISTA ILUSTRATIVA DEL SISTEMA</span><b>Así podría verse tu espacio de trabajo en NUBENTA</b></div></div></div>'+
      '<p class="nb-work-disclaimer">'+esc(data.note)+'</p></section>';
  }

  function init(){
    const main=document.getElementById("mainContent");
    if(!main || !location.pathname.toLowerCase().includes("/soluciones/")) return;
    const slug=decodeURIComponent(location.pathname.split("/").pop().replace(/\.html?$/i,""));
    const data=pages[slug];
    if(!data || main.querySelector(".nb-work-preview")) return;
    const hero=main.querySelector(".solution-hero");
    if(!hero) return;
    hero.insertAdjacentHTML("afterend",build(data));
    main.classList.add("nb-product-page");
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();