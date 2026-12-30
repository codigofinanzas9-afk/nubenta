/* NUBENTA · experiencia de migración guiada */
(function(){
 "use strict";
 const nativeExcelCenter=window.excelCenter;
 const nativeExcelLoadSheet=window.excelLoadSheet;
 const nativeExcelReadFile=window.excelReadFile;
 const nativeExcelCommitImport=window.excelCommitImport;
 const nativeHomeDashboard=window.homeDashboard;
 const platformLabels={excel:"Excel o CSV propio",tango:"Tango Gestión",bejerman:"Bejerman",xubio:"Xubio",contabilium:"Contabilium",holistor:"Holistor",odoo:"Odoo",quickbooks:"QuickBooks",xero:"Xero",zoho:"Zoho Books",alegra:"Alegra",siigo:"Siigo",other:"Otro sistema"};
 const sourceOptions=Object.keys(platformLabels).map(function(k){return '<option value="'+k+'">'+platformLabels[k]+'</option>'}).join("");
 function currentState(){return NUBENTA_EXCEL_STATE}
 function norm(s){return excelNormalize(s)}
 function semanticSheetTarget(sheetName){
  const n=norm(sheetName||"");
  if(/reinteg|reembols|rendicion|viatico|gastosviaje/.test(n))return "reimbursements";
  if(/mantenim|reparac|serviciotecnico|taller|servicepreventivo/.test(n))return "maintenance_records";
  if(/consfinal|consumofinal|consumo|egreso|gasto/.test(n))return "operating_expenses";
  return "";
 }
 function detectTarget(headers,sheetName){
  const normalized=headers.map(norm),joined=" "+normalized.join(" ")+" ";
  const sheetNorm=norm(sheetName||""),sheetKey=semanticSheetTarget(sheetName);
  const hrSheetName=/(emplead|legajo|personal|rrhh|recursoshumanos|nomina)/.test(sheetNorm);
  const hrSignals=["legajo","cuil","fechaingreso","remuneracion","sueldo","liquidacion","puesto","cargo","contrato"];
  const hrStrongHits=hrSignals.filter(function(signal){return normalized.some(function(h){return h===signal||h.indexOf(signal)>=0})}).length;
  const signatures={
   suppliers:["proveedor","proveedores","razonsocialproveedor","codigoproveedor","cuitproveedor","cuentacorrienteproveedor"],
   customers:["cliente","clientes","codigocliente","cuitcliente","cuentacorrientecliente","limitecredito"],
   journal:["asiento","numeroasiento","debe","haber","cuentacontable","comprobante","debit","credit"],
   adjustments:["ajustecontable","asientoajuste","cuentacontable","reexpresion"],
   bank:["extractobancario","fechabancaria","fechavalor","saldobancario","debitobancario","creditobancario","conciliado"],
   purchase_orders:["ordencompra","pedidodecompra","proveedor","recepcion","costounitario","fechaentrega"],
   sales_orders:["pedidodeventa","ordenventa","cliente","preciounitario","estadocobro","factura"],
   stock:["sku","existencia","stock","inventario","deposito","codigoproducto"],
   hr_employees:["empleado","legajo","fechaingreso","remuneracion","cuil","puesto","cargo"],
   fixed_assets:["activofijo","biendeuso","amortizacion","depreciacion","valororigen","vidautil"],
   budgets:["presupuesto","desvio","previsto","centrodecosto","proyeccion"],
   production_orders:["ordenproduccion","materiaprima","consumounitario","productoterminado","manoobra"],
   shipments:["despacho","remito","transportista","tracking","destinatario"],
   warehouses:["deposito","almacen","ubicaciondeposito","capacidad"],
   foreign_trade:["aduana","despachoimportacion","exportacion","importacion","tipocambio","paisdestino"],
   operating_expenses:["gasto","gastos","consumo","consumofinal","consfinal","egreso","importe","monto"],
   maintenance_records:["mantenimiento","reparacion","service","taller","ordenservicio","equipo"],
   reimbursements:["reintegro","reintegros","reembolso","rendicion","viatico","solicitante","comprobante"]
  };
  const ranked=Object.entries(NUBENTA_EXCEL_TARGETS).map(function(entry){
   const key=entry[0],target=entry[1],required=target.fields.filter(function(f){return !!f[2]});
   let matched=0,requiredMatched=0,matchedLabels=[];const usedHeaders=new Set();
   target.fields.forEach(function(field){
    const aliases=[norm(field[0]),norm(field[1])].concat((field[3]||[]).map(norm)).filter(Boolean);
    const found=normalized.findIndex(function(h,index){
     return !usedHeaders.has(index)&&aliases.some(function(alias){
      if(!alias)return false;
      if(h===alias)return true;
      return alias.length>=6&&h.length>=6&&(h.indexOf(alias)>=0||alias.indexOf(h)>=0);
     });
    });
    if(found>=0){usedHeaders.add(found);matched++;matchedLabels.push(field[1]);if(field[2])requiredMatched++}
   });
   const requiredRatio=required.length?requiredMatched/required.length:0;
   const coverage=target.fields.length?matched/target.fields.length:0;
   const signals=signatures[key]||[];
   const signalHits=signals.filter(function(signal){return normalized.some(function(h){return h===norm(signal)||h.indexOf(norm(signal))>=0})}).length;
   const signalScore=signals.length?Math.min(1,signalHits/Math.min(3,signals.length)):0;
   const sheetHit=sheetKey===key?1:0;
   const score=requiredRatio*.38+coverage*.17+signalScore*.21+sheetHit*.24;
   return {key:key,target:target,score:score,matched:matched,requiredMatched:requiredMatched,requiredTotal:required.length,labels:matchedLabels,signalHits:signalHits,sheetHit:sheetHit};
  }).sort(function(a,b){return b.score-a.score});
  const candidates=ranked.filter(function(c){
   if(sheetKey&&c.key!==sheetKey)return false;
   if(c.matched<2||c.requiredMatched<Math.min(2,c.requiredTotal))return false;
   if(c.score<(sheetKey===c.key ? .47 : .62))return false;
   if(c.key==="hr_employees"){
    const hrEvidence=hrSheetName||(hrStrongHits>=3&&c.signalHits>=2);
    if(!hrEvidence||c.signalHits<2||c.requiredMatched<2)return false;
   }
   if(c.key==="fixed_assets"&&(c.signalHits<1||c.requiredMatched<2))return false;
   return true;
  });
  if(!candidates.length)return {key:null,candidates:[],best:null,sheetKey:sheetKey};
  const best=candidates[0],second=candidates[1];
  if(second&&second.score>=best.score-.045&&second.sheetHit===best.sheetHit)return {key:null,ambiguous:true,candidates:candidates.slice(0,3),best:null,sheetKey:sheetKey};
  return {key:best.key,candidates:candidates.slice(0,3),best:best,sheetKey:sheetKey};
 }
 function findHeaderRow(matrix,sheetName){
  const limit=Math.min(matrix.length,40),sheetKey=semanticSheetTarget(sheetName);
  let best=null;
  for(let i=0;i<limit;i++){
   const row=matrix[i]||[],headers=row.map(function(v,j){return String(v??"").trim()||"Columna "+(j+1)}),nonEmpty=row.filter(function(v){return String(v??"").trim()!==""});
   if(nonEmpty.length<2)continue;
   const detection=detectTarget(headers,sheetName);
   const textCount=nonEmpty.filter(function(v){return typeof v==="string"&&!/^[-+ ]?\d+(?:[.,]\d+)?$/.test(v.trim())}).length;
   const textRatio=textCount/nonEmpty.length,unique=new Set(headers.map(norm).filter(Boolean)).size;
   const quality=(detection.best?detection.best.score*100:0)+Math.min(nonEmpty.length,10)*1.2+textRatio*3+Math.min(unique,10)*.35;
   if(!best||quality>best.quality)best={index:i,headers:headers,detection:detection,quality:quality};
  }
  if(!best)return {index:0,headers:[],detection:{key:null,candidates:[],sheetKey:sheetKey},count:0};
  return Object.assign(best,{count:matrix.slice(best.index+1).filter(function(row){return row.some(function(v){return String(v??"").trim()!==""})}).length});
 }
 function showMatch(message,kind,meta,score){
  const box=document.getElementById("excelSmartMatch");if(!box)return;
  box.className="migration-match"+(kind==="warning"?" is-warning":kind==="manual"?" is-manual":"");
  box.innerHTML=message+(meta&&meta.length?'<div class="migration-match-meta">'+meta.map(function(x){return "<span>"+x+"</span>"}).join("")+"</div>":"")+(typeof score==="number"?'<div class="migration-confidence"><span style="width:'+Math.max(0,Math.min(100,score))+'%"></span></div>':"");
 }
 function runDetection(sheetName){
  const state=currentState(),targetSelect=document.getElementById("excelTarget");
  if(!state||!state.headers||!state.headers.length)return;
  const result=detectTarget(state.headers,sheetName||state.sheetName);state.detectedTarget=result.key||"";state.detectionScore=result.best?Math.round(result.best.score*100):0;
  if(result.key){
   const best=result.best,target=best.target;state.target=result.key;state.mapping=excelSuggestMapping(state.headers,target.fields);
   if(targetSelect)targetSelect.value=result.key;excelRenderMapping();
   showMatch("<strong>Destino recomendado: "+target.label+"</strong>NUBENTA reconoció "+best.matched+" de "+target.fields.length+" campos y detectó señales propias de este tipo de registro. Preparó el destino y el mapeo; revisá los datos antes de confirmar.","good",["Reconocimiento estimado: "+Math.round(best.score*100)+"%",""+best.requiredMatched+" campos obligatorios identificados"],Math.round(best.score*100));
  }else{
   state.target="";state.mapping={};if(targetSelect)targetSelect.value="";
   const alternatives=(result.candidates||[]).map(function(c){return c.target.label}).join(", ");
   const sheetSuggestion=result.sheetKey&&NUBENTA_EXCEL_TARGETS[result.sheetKey]?"El nombre de la hoja sugiere "+NUBENTA_EXCEL_TARGETS[result.sheetKey].label+", pero las columnas todavía no aportan evidencia suficiente para asignarla con seguridad.":"";const reason=result.ambiguous?"Hay más de un destino posible ("+alternatives+").":(sheetSuggestion||"Todavía no hay suficientes encabezados reconocibles.");
   showMatch("<strong>Necesitamos una indicación tuya</strong>"+reason+" Elegí el módulo de destino. Después NUBENTA relacionará las columnas y te mostrará una vista previa.","warning",["No se importó ningún dato"]);
   const mapping=document.getElementById("excelMapping");if(mapping)mapping.innerHTML="";
  }
 }
 if(nativeExcelCenter){
  window.excelCenter=function(){
   let html=nativeExcelCenter();
   const intro='<section class="migration-welcome"><div><div class="migration-eyebrow"><i></i> Migración asistida · Excel Inteligente</div><h2>Traé tu información a NUBENTA. No empieces de cero.</h2><p>Subí tus Excel o CSV, revisá cómo se organizan y confirmá la importación. Después podés descargar los datos en Excel y generar un informe financiero con indicadores, análisis ejecutivo y datos para gráficos del dashboard.</p></div><div class="migration-benefits"><div class="migration-benefit"><i>✓</i><span><b>Reconoce columnas</b><br>Detecta datos como clientes, proveedores, productos, importes y fechas.</span></div><div class="migration-benefit"><i>↗</i><span><b>Ordena por área</b><br>Propone el destino: ventas, compras, inventario, bancos o contabilidad.</span></div><div class="migration-benefit"><i>✓</i><span><b>Vos conservás el control</b><br>Revisa errores y duplicados; nada se incorpora sin tu confirmación.</span></div></div></section><div class="migration-step-strip"><div class="migration-step"><span>1</span>Subí tu archivo</div><div class="migration-step"><span>2</span>NUBENTA lo analiza</div><div class="migration-step"><span>3</span>Revisá la vista previa</div><div class="migration-step"><span>4</span>Confirmá la importación</div></div>';
   html=html.replace('<div class="hint">Importá libros Excel existentes',intro+'<div class="hint">Importá libros Excel existentes');
   html=html.replace('Importá libros Excel existentes y distribuí su información en el módulo correcto. NUBENTA analiza encabezados, valida datos y muestra una vista previa antes de guardar. No modifica registros existentes ni confirma una carga sin tu autorización.','La importación es guiada y reversible por lote. Podés traer tus datos gradualmente mientras preparás el cambio de sistema.');
   html=html.replace('<div class="form-grid"><div class="field"><label for="excelTarget">Módulo de destino</label>','<div class="migration-source"><div class="field"><label for="excelSourcePlatform">¿Qué sistema utilizás actualmente?</label><select id="excelSourcePlatform">'+sourceOptions+'</select></div><div class="migration-source-note"><strong>Importante:</strong> elegí tu sistema para identificar el origen. Exportá desde allí un archivo Excel o CSV y cargalo acá. Esto no conecta ni modifica la otra plataforma.</div></div><div class="form-grid"><div class="field"><label for="excelTarget">Destino de los datos</label>');
   html=html.replace('<select id="excelTarget">','<select id="excelTarget"><option value="auto">Que NUBENTA lo detecte</option><option value="">Elegir destino manualmente</option>');
   html=html.replace('<div id="excelWorkbookArea" class="hidden">','<div id="excelWorkbookArea" class="hidden"><div class="migration-match is-manual" id="excelSmartMatch" role="status" aria-live="polite"><strong>Archivo listo para analizar</strong>NUBENTA estudiará los encabezados de la hoja seleccionada y te propondrá un destino. Podés cambiarlo cuando quieras.</div>');
   html=html.replace('Seleccioná tu archivo Excel','Arrastrá tu archivo acá o seleccionalo');
   html=html.replace('Formatos admitidos: .xlsx, .xls y .csv. También podés elegirlo desde Google Drive.','Formatos admitidos: .xlsx, .xls y .csv. Si el libro tiene varias hojas, revisalas una por una y confirmá cada destino.');
   html=html.replace("['Fecha','Archivo','Destino','Registros','Estado','Acción']","['Fecha','Archivo','Origen','Destino','Registros','Estado','Acción']");
   html=html.replace('<td>\${esc(b.fileName)}</td><td>\${esc(NUBENTA_EXCEL_TARGETS[b.target]?.label||b.target)}</td>','<td>\${esc(b.fileName)}</td><td>\${esc(platformLabels[b.sourcePlatform]||b.sourcePlatform||"Excel o CSV")}</td><td>\${esc(NUBENTA_EXCEL_TARGETS[b.target]?.label||b.target)}</td>');
   return html;
  };
 }
 if(nativeExcelLoadSheet){
  window.excelLoadSheet=function(name){
   const state=currentState(),previousSheet=state&&state.sheetName,previousManual=state&&state.manualTarget;
   const result=nativeExcelLoadSheet(name);
   if(state&&state.workbook&&window.XLSX){
    if(previousSheet!==name)state.manualTarget=false;
    const matrix=window.XLSX.utils.sheet_to_json(state.workbook.Sheets[name],{header:1,defval:"",raw:true});
    const header=findHeaderRow(matrix,name),headers=header.headers;
    if(headers.length){
     const dataRows=matrix.slice(header.index+1).map(function(row,index){return {row:row,rowNumber:header.index+index+2}}).filter(function(entry){return entry.row.some(function(v){return String(v??"").trim()!==""})});
     state.headers=headers;state.rows=dataRows.map(function(entry){return entry.row});state.sourceRowNumbers=dataRows.map(function(entry){return entry.rowNumber});
     state.sheetName=name;state.headerRowIndex=header.index+1;state.mapping={};
     const label=document.getElementById("excelFileLabel");
     if(label)label.textContent=state.fileName+" · "+name+" · encabezados en fila "+(header.index+1)+" · "+state.rows.length+" filas";
     if(typeof excelRenderMapping==="function")excelRenderMapping();
    }
    if(state.manualTarget!==true)runDetection(name);
    else if(previousManual===true&&state.target&&NUBENTA_EXCEL_TARGETS[state.target]){state.mapping=excelSuggestMapping(state.headers,NUBENTA_EXCEL_TARGETS[state.target].fields);excelRenderMapping()}
   }
   return result;
  };
 }
 function analyzeWorkbookSheets(){
  const state=currentState(),wb=state&&state.workbook,area=document.getElementById("excelWorkbookArea");
  if(!wb||!area||!window.XLSX)return;
  const rows=wb.SheetNames.map(function(name){
   const matrix=window.XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:"",raw:true}),header=findHeaderRow(matrix,name),match=header.detection,best=match.best;
   const suggested=match.key&&best?best.target.label:(match.sheetKey&&NUBENTA_EXCEL_TARGETS[match.sheetKey]?"Revisar · "+NUBENTA_EXCEL_TARGETS[match.sheetKey].label:(match.ambiguous?"Revisión manual":"Destino no identificado"));
   return {name:name,count:header.count,label:suggested,score:best?Math.round(best.score*100):0,headerRow:header.index+1,ambiguous:!match.key};
  });
  let summary=document.getElementById("excelMultiSheetSummary");
  if(!summary){summary=document.createElement("section");summary.id="excelMultiSheetSummary";summary.className="migration-match";area.insertBefore(summary,area.firstChild)}
  summary.innerHTML="<strong>Análisis del libro completo</strong><p>NUBENTA revisó "+rows.length+" hoja(s). Esta es la organización sugerida para cada una; seleccioná las hojas y revisá su vista previa antes de importar.</p><div class='migration-match-meta'>"+rows.map(function(row){return "<span>"+esc(row.name)+": "+esc(row.label)+" · "+row.count+" filas · encabezados en fila "+row.headerRow+(row.score?" · "+row.score+"% estimado":"")+"</span>"}).join("")+"</div>";
 }
 if(nativeExcelReadFile){
  window.excelReadFile=async function(file){
   if(!file)return;const state=currentState();state.manualTarget=false;state.sourcePlatform=document.getElementById("excelSourcePlatform")?.value||"excel";
   const targetSelect=document.getElementById("excelTarget");if(targetSelect)targetSelect.value="auto";
   const result=await nativeExcelReadFile(file);analyzeWorkbookSheets();return result;
  };
 }
 if(nativeExcelCommitImport){
  window.excelCommitImport=async function(){
   const state=currentState(),before=new Set(get("excel_import_batches",[]).map(function(b){return b.id}));
   const sourcePlatform=document.getElementById("excelSourcePlatform")?.value||state.sourcePlatform||"excel",detectedTarget=state.detectedTarget||state.target||"";
   const result=await nativeExcelCommitImport();
   const batches=get("excel_import_batches",[]),created=batches.find(function(b){return !before.has(b.id)});
   if(created){created.sourcePlatform=sourcePlatform;created.detectedTarget=detectedTarget;set("excel_import_batches",batches);renderModule()}
   return result;
  };
 }
 if(nativeHomeDashboard){
  window.homeDashboard=function(){
   let html=nativeHomeDashboard();
   html=html.replace('Tu actividad empresarial, organizada en un solo lugar. Consultá los indicadores, revisá pendientes y accedé a tus herramientas.','Cargá tus Excel, organizá la información por módulo y consultá un tablero con indicadores, evolución financiera y próximos pasos. Descargá informes ejecutivos para trabajar y compartir.');
   html=html.replace('<div class="home-hero-actions">','<div class="home-hero-actions"><button class="btn" type="button" data-home-open="30">Traer mis datos</button><button class="btn secondary" type="button" data-home-open="29">Ver guía de uso</button>');
   const stores=["journal","bank","stock","suppliers","purchase_orders","customers","sales_orders","production_orders","hr_employees","fixed_assets"];
   const hasOperationalData=stores.some(function(key){const rows=get(key,[]);return Array.isArray(rows)&&rows.length>0})||!!get("financial_diagnostic_last",null);
   if(!hasOperationalData){
    const start='<section class="first-use-guide"><div class="first-use-header"><div><div class="first-use-eyebrow"><span></span> TU PRIMER DÍA EN NUBENTA</div><h2>Empecemos por lo importante.</h2><p>No necesitás conocer todos los módulos. Seguí esta guía para traer tu información, preparar tu espacio y obtener tu primera lectura del negocio.</p></div><div class="first-use-progress"><strong>Tu espacio está listo para configurarse</strong><div><span></span></div><small>Estos pasos se completan con tus propios datos.</small></div></div><div class="first-use-steps"><button class="first-use-step first-use-step-primary" type="button" data-home-open="30"><span class="first-use-step-top"><i>01</i><b>PRIMER PASO</b></span><span class="first-use-step-icon">↥</span><strong>Traé tus archivos Excel</strong><small>Importá tus planillas actuales. NUBENTA te ayuda a reconocer columnas y ubicarlas en cada módulo.</small><span class="first-use-step-link">Abrir Excel Inteligente <b>→</b></span></button><button class="first-use-step" type="button" data-home-open="31"><span class="first-use-step-top"><i>02</i><b>OPCIONAL</b></span><span class="first-use-step-icon">↗</span><strong>Conectá Google Drive</strong><small>Autorizá tu cuenta para elegir archivos desde Drive y guardar tus informes.</small><span class="first-use-step-link">Configurar conexión <b>→</b></span></button><button class="first-use-step" type="button" data-home-open="10"><span class="first-use-step-top"><i>03</i><b>CONFIGURACIÓN</b></span><span class="first-use-step-icon">≡</span><strong>Prepará tus cuentas</strong><small>Revisá el catálogo contable y adaptalo a la actividad de tu empresa.</small><span class="first-use-step-link">Abrir plan de cuentas <b>→</b></span></button><button class="first-use-step" type="button" data-home-open="0"><span class="first-use-step-top"><i>04</i><b>ANÁLISIS</b></span><span class="first-use-step-icon">⌁</span><strong>Conocé tus números</strong><small>Generá un diagnóstico con ingresos, gastos, liquidez y rentabilidad.</small><span class="first-use-step-link">Crear diagnóstico <b>→</b></span></button></div><div class="first-use-footer"><span>¿Preferís aprender primero?</span><button type="button" data-home-open="29">Abrí las guías de NUBENTA Academy <b>→</b></button><small>Podés volver a esta guía desde el Panel principal.</small></div></section>';
    html=html.replace('<div class="home-kpis home-kpis-premium">',start+'<div class="home-kpis home-kpis-premium hidden">');
    html=html.replace('<div class="home-dashboard-grid">','<div class="home-dashboard-grid hidden">');
    html=html.replace('<div class="home-section-title"><h2>Accesos directos</h2>','<div class="home-section-title hidden"><h2>Accesos directos</h2>');
    html=html.replace('<div class="home-quick-grid home-quick-grid-premium">','<div class="home-quick-grid home-quick-grid-premium hidden">');
    html=html.replace('<div class="home-bottom-grid">','<div class="home-bottom-grid hidden">');
   }
   const report=get("financial_diagnostic_last",null);
   if(report&&report.metrics){
    const m=report.metrics,q=report.ratios||{},cur=report.currency||"ARS",fmtNum=v=>Number(v||0).toLocaleString("es-AR",{maximumFractionDigits:2}),fmtMoney=v=>new Intl.NumberFormat("es-AR",{style:"currency",currency:cur,maximumFractionDigits:0}).format(Number(v||0));
    const executive=typeof financialExecutiveNarrative==="function"?financialExecutiveNarrative(report):{paragraphs:["Informe generado a partir de los datos guardados."],missing:[]};
    const trend=typeof diagnosticTrendRows==="function"?(diagnosticTrendRows(report,"monthly")||[]):[];
    const max=Math.max(1,...trend.flatMap(x=>[Number(x.income)||0,Number(x.expenses)||0,Math.abs(Number(x.net)||0)]));
    const bars=trend.length?trend.slice(-8).map(x=>'<div class="nubenta-report-bar-group"><div class="nubenta-report-bars"><i class="income" style="height:'+Math.max(3,(Number(x.income)||0)/max*100)+'%"></i><i class="expense" style="height:'+Math.max(3,(Number(x.expenses)||0)/max*100)+'%"></i><i class="net" style="height:'+Math.max(3,Math.abs(Number(x.net)||0)/max*100)+'%"></i></div><small>'+esc(x.label||"")+'</small></div>').join(""):'<div class="nubenta-report-empty">Todavía no hay períodos suficientes para mostrar una evolución. Completá y guardá el diagnóstico para generar el gráfico.</div>';
    const indicatorRows=[["Ingresos",fmtMoney(m.income)],["Costo de ventas",fmtMoney(m.costSales)],["Gastos operativos",fmtMoney(m.operating)],["Resultado neto",fmtMoney(m.net)],["Margen neto",q.netMargin==null?"No disponible":fmtNum(q.netMargin)+"%"],["Liquidez corriente",q.currentRatio==null?"No disponible":fmtNum(q.currentRatio)+" veces"],["Endeudamiento",q.debtRatio==null?"No disponible":fmtNum(q.debtRatio)+"%"],["Capital de trabajo",fmtMoney(Number(m.currentAssets||0)-Number(m.currentLiabilities||0))]];
    const alertRows=[...(report.alerts||[]).map(x=>x.text||String(x)),...(report.recommendations||[])];
    const reportHtml='<section class="nubenta-financial-report"><div class="nubenta-report-heading"><div><span class="nubenta-report-kicker">INFORME FINANCIERO · '+esc(report.period||"PERÍODO ANALIZADO")+'</span><h2>Tu información financiera, explicada con claridad</h2><p>Empresa: '+esc(report.companyLabel||(window.NUBENTA_ACTIVE_COMPANY&&window.NUBENTA_ACTIVE_COMPANY.name)||"Empresa activa")+' · Moneda: '+esc(cur)+'</p></div><button class="btn" type="button" onclick="excelExportFinancialReport()">Descargar informe Excel</button></div><div class="nubenta-report-section"><div class="nubenta-report-section-title"><span>01</span><div><h3>Dashboard financiero</h3><p>Evolución de ingresos, gastos y resultado neto.</p></div></div><div class="nubenta-report-chart"><div class="nubenta-report-legend"><span><i class="income"></i>Ingresos</span><span><i class="expense"></i>Gastos</span><span><i class="net"></i>Resultado neto</span></div><div class="nubenta-report-bars-wrap">'+bars+'</div></div></div><div class="nubenta-report-section"><div class="nubenta-report-section-title"><span>02</span><div><h3>Resumen ejecutivo</h3><p>Una lectura profesional y entendible de la situación del negocio.</p></div></div><div class="nubenta-report-executive">'+(executive.paragraphs||[]).map(p=>'<p>'+esc(p)+'</p>').join("")+(executive.missing&&executive.missing.length?'<p class="nubenta-report-note">Información pendiente: '+executive.missing.map(esc).join(" · ")+'</p>':"")+'</div></div><div class="nubenta-report-section"><div class="nubenta-report-section-title"><span>03</span><div><h3>Indicadores financieros</h3><p>Resultados calculados con los datos guardados.</p></div></div><div class="nubenta-report-kpis">'+indicatorRows.map(x=>'<div><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join("")+'</div></div><div class="nubenta-report-section"><div class="nubenta-report-section-title"><span>04</span><div><h3>Datos para gráficos</h3><p>Valores que alimentan la evolución financiera.</p></div></div><div class="nubenta-report-table-wrap"><table class="nubenta-report-table"><thead><tr><th>Período</th><th>Ingresos</th><th>Gastos</th><th>Resultado neto</th></tr></thead><tbody>'+(trend.length?trend.map(x=>'<tr><td>'+esc(x.label||"")+'</td><td>'+fmtMoney(x.income)+'</td><td>'+fmtMoney(x.expenses)+'</td><td>'+fmtMoney(x.net)+'</td></tr>').join(""):'<tr><td colspan="4">Sin datos históricos suficientes.</td></tr>')+'</tbody></table></div></div><div class="nubenta-report-section"><div class="nubenta-report-section-title"><span>05</span><div><h3>Alertas y acciones recomendadas</h3><p>Aspectos para revisar y próximos pasos sugeridos.</p></div></div><div class="nubenta-report-alerts">'+(alertRows.length?alertRows.map((x,i)=>'<div><b>'+(i+1)+'.</b><p>'+esc(x)+'</p></div>').join(""):'<p>No se registraron alertas específicas. Revisá igualmente la integridad y actualidad de los datos antes de decidir.</p>')+'</div></div><p class="nubenta-report-disclaimer">Este análisis se basa en la información cargada y guardada en NUBENTA. Los datos faltantes no se estiman; verificá la documentación contable e impositiva antes de tomar decisiones.</p></section>';
    if(!html.includes("nubenta-financial-report"))html=html.replace('<div class="home-kpis home-kpis-premium">',reportHtml+'<div class="home-kpis home-kpis-premium">');
   }
   return html;
  };
 }
 function enhanceExcelUI(){
  const target=document.getElementById("excelTarget");if(!target||target.dataset.smartReady==="1")return;
  target.dataset.smartReady="1";target.value="auto";currentState().target="auto";currentState().manualTarget=false;
  const platform=document.getElementById("excelSourcePlatform");
  if(platform){platform.value=currentState().sourcePlatform||"excel";platform.addEventListener("change",function(){currentState().sourcePlatform=platform.value})}
  target.addEventListener("change",function(){
   const state=currentState();
   if(target.value==="auto"){state.manualTarget=false;runDetection()}
   else if(target.value===""){state.manualTarget=false;state.target="";state.mapping={};const m=document.getElementById("excelMapping");if(m)m.innerHTML="";showMatch("<strong>Elegí el destino de los datos</strong>Seleccioná el módulo donde querés organizar esta hoja. NUBENTA volverá a sugerir columnas para ese destino.","manual",["Podés cambiar esta decisión antes de importar"])}
   else{state.manualTarget=true;state.target=target.value;state.mapping=excelSuggestMapping(state.headers,NUBENTA_EXCEL_TARGETS[state.target].fields);excelRenderMapping();showMatch("<strong>Destino elegido: "+NUBENTA_EXCEL_TARGETS[state.target].label+"</strong>Las columnas se relacionaron con este módulo. Revisá el mapeo antes de validar.","manual",["Selección manual"])}
  });
  const zone=document.getElementById("excelDropZone");
  if(zone){
   ["dragenter","dragover"].forEach(function(type){zone.addEventListener(type,function(e){e.preventDefault();zone.classList.add("is-dragging")})});
   ["dragleave","drop"].forEach(function(type){zone.addEventListener(type,function(e){e.preventDefault();zone.classList.remove("is-dragging")})});
   zone.addEventListener("drop",function(e){const file=e.dataTransfer?.files?.[0];if(file)window.excelReadFile(file)});
  }
  const reset=document.getElementById("excelReset");
  reset?.addEventListener("click",function(){setTimeout(function(){const s=document.getElementById("excelTarget");if(s){s.value="auto";currentState().target="auto";currentState().manualTarget=false}},0)});
 }
 const observer=new MutationObserver(function(){enhanceExcelUI()});
 const content=document.getElementById("content");if(content)observer.observe(content,{childList:true,subtree:true});
 enhanceExcelUI();
 // El HTML inicial ya dibujó el panel antes de que cargara este complemento diferido.
 // Volvemos a pintar el inicio para mostrar el acceso de migración desde el primer ingreso.
 if(typeof active!=="undefined"&&active===18&&typeof renderModule==="function")renderModule();
})();