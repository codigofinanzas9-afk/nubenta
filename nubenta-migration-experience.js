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
 function detectTarget(headers){
  const normalized=headers.map(norm);
  const candidates=Object.entries(NUBENTA_EXCEL_TARGETS).map(function(entry){
   const key=entry[0],target=entry[1],required=target.fields.filter(function(f){return !!f[2]});
   let matched=0,requiredMatched=0,matchedLabels=[];
   target.fields.forEach(function(field){
    const aliases=[norm(field[0]),norm(field[1])].concat((field[3]||[]).map(norm)).filter(Boolean);
    const found=normalized.findIndex(function(h){return aliases.some(function(a){return a&&(h===a||(a.length>=4&&h.indexOf(a)>=0)||(h.length>=5&&a.indexOf(h)>=0))})});
    if(found>=0){matched++;matchedLabels.push(field[1]);if(field[2])requiredMatched++}
   });
   const requiredRatio=required.length?requiredMatched/required.length:0,coverage=target.fields.length?matched/target.fields.length:0,score=requiredRatio*.68+coverage*.32;
   return {key:key,target:target,score:score,matched:matched,requiredMatched:requiredMatched,requiredTotal:required.length,labels:matchedLabels};
  }).filter(function(c){return c.matched>=2&&c.requiredMatched>=1&&c.score>=.48}).sort(function(a,b){return b.score-a.score});
  if(!candidates.length)return {key:null,candidates:[]};
  if(candidates[1]&&candidates[1].score>=candidates[0].score-.085)return {key:null,ambiguous:true,candidates:candidates.slice(0,3)};
  return {key:candidates[0].key,candidates:candidates.slice(0,3),best:candidates[0]};
 }
 function showMatch(message,kind,meta,score){
  const box=document.getElementById("excelSmartMatch");if(!box)return;
  box.className="migration-match"+(kind==="warning"?" is-warning":kind==="manual"?" is-manual":"");
  box.innerHTML=message+(meta&&meta.length?'<div class="migration-match-meta">'+meta.map(function(x){return "<span>"+x+"</span>"}).join("")+"</div>":"")+(typeof score==="number"?'<div class="migration-confidence"><span style="width:'+Math.max(0,Math.min(100,score))+'%"></span></div>':"");
 }
 function runDetection(){
  const state=currentState(),targetSelect=document.getElementById("excelTarget");
  if(!state||!state.headers||!state.headers.length)return;
  const result=detectTarget(state.headers);state.detectedTarget=result.key||"";state.detectionScore=result.best?Math.round(result.best.score*100):0;
  if(result.key){
   const best=result.best,target=best.target;state.target=result.key;state.mapping=excelSuggestMapping(state.headers,target.fields);
   if(targetSelect)targetSelect.value=result.key;excelRenderMapping();
   showMatch("<strong>Destino recomendado: "+target.label+"</strong>NUBENTA reconoció "+best.matched+" de "+target.fields.length+" campos y propone organizar esta hoja en el módulo correspondiente. Revisá las columnas antes de continuar.","good",["Reconocimiento estimado: "+Math.round(best.score*100)+"%",""+best.requiredMatched+" campos obligatorios identificados"],Math.round(best.score*100));
  }else{
   state.target="";state.mapping={};if(targetSelect)targetSelect.value="";
   const alternatives=(result.candidates||[]).map(function(c){return c.target.label}).join(", ");
   const reason=result.ambiguous?"Hay más de un destino posible ("+alternatives+").":"Todavía no hay suficientes encabezados reconocibles.";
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
  window.excelLoadSheet=function(name){const result=nativeExcelLoadSheet(name),state=currentState();if(state&&state.manualTarget!==true)runDetection();return result};
 }
 if(nativeExcelReadFile){
  window.excelReadFile=async function(file){
   if(!file)return;const state=currentState();state.manualTarget=false;state.sourcePlatform=document.getElementById("excelSourcePlatform")?.value||"excel";
   const targetSelect=document.getElementById("excelTarget");if(targetSelect)targetSelect.value="auto";
   return nativeExcelReadFile(file);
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