(function(){
"use strict";
const industryStories={
"Comercio minorista":{
 reality:"En un comercio, cada venta impacta en la caja y en el stock. Tener compras, proveedores, cobranzas y movimientos en lugares separados dificulta saber qué reponer, qué rota y cómo está funcionando el negocio.",
 focus:"Una mirada ordenada del mostrador, el depósito y la administración.",
 flow:[["Registrá la actividad comercial","Organizá ventas, cobranzas y la información de cada cliente."],["Dale contexto al stock","Relacioná compras, proveedores y movimientos para revisar disponibilidad y reposición."],["Revisá caja y resultados","Consultá ingresos, egresos y reportes para entender la evolución del comercio."]],
 result:"Una visión más clara de lo que se vende, lo que se compra y lo que necesita atención."
},
"Manufactura e industria":{
 reality:"La fabricación necesita coordinar materiales, órdenes, consumos, compras y costos. Cuando cada dato queda aislado, es más difícil entender qué necesita una orden y cómo repercute en el resultado.",
 focus:"Del abastecimiento al seguimiento de la producción.",
 flow:[["Prepará materiales e insumos","Organizá existencias y compras vinculadas a los procesos de fabricación."],["Seguí las órdenes","Registrá etapas, cantidades, consumos y mermas para revisar el avance."],["Analizá costos y resultados","Reuní información operativa y financiera para estudiar cada proceso."]],
 result:"Más contexto para planificar, revisar consumos y comprender los costos de fabricación."
},
"Agroindustria":{
 reality:"La actividad agroindustrial combina compras de insumos, proveedores, depósitos, costos y distintos momentos de operación. Necesitás ordenar la información para consultar qué se utilizó y cuánto representa cada actividad.",
 focus:"Administración y costos con una lectura organizada por actividad.",
 flow:[["Organizá compras e insumos","Centralizá proveedores, pedidos y documentación de abastecimiento."],["Seguí existencias y movimientos","Consultá inventarios y depósitos para mantener referencias de disponibilidad."],["Revisá costos y finanzas","Agrupá información económica y reportes para analizar cada actividad."]],
 result:"Información administrativa y económica mejor organizada para evaluar cada operación."
},
"Construcción y proyectos":{
 reality:"Cada obra o proyecto tiene presupuesto, compras, materiales, avances y gastos propios. Sin una referencia común, comparar lo previsto con lo ejecutado se vuelve una tarea lenta.",
 focus:"Cada proyecto con sus números, materiales y seguimiento.",
 flow:[["Definí el presupuesto","Organizá importes previstos por obra, etapa o rubro."],["Seguí compras y materiales","Reuní pedidos, recepciones y movimientos asociados al proyecto."],["Compará avances y costos","Revisá gastos y ejecución frente a lo planificado para identificar desvíos."]],
 result:"Más claridad para revisar el uso de recursos y el avance económico de cada proyecto."
},
"Distribuidores y mayoristas":{
 reality:"La distribución necesita conectar pedidos, clientes, stock, depósitos y entregas. Cuando la información se fragmenta, aumenta la incertidumbre sobre la disponibilidad y el estado de cada operación.",
 focus:"Del pedido al depósito y la entrega, con información conectada.",
 flow:[["Organizá pedidos y clientes","Mantené a mano la información comercial y las operaciones abiertas."],["Consultá stock por depósito","Revisá existencias y movimientos para preparar la mercadería."],["Dale seguimiento a la entrega","Ordená preparación, despacho y cuentas corrientes para consultar cada compromiso."]],
 result:"Una referencia común para ventas, administración, depósito y logística."
},
"Droguerías y laboratorios":{
 reality:"El trabajo con productos requiere información consistente de catálogos, proveedores y existencias. Cuando corresponde, también necesitás identificar lotes y vencimientos con reglas acordes a la operación.",
 focus:"Catálogos y existencias organizados para una revisión más precisa.",
 flow:[["Ordená el catálogo","Mantené identificados productos, códigos, presentaciones y categorías."],["Revisá lotes y vencimientos","Organizá esos datos cuando el módulo y la configuración correspondiente estén habilitados."],["Conectá compras y ventas","Consultá proveedores, movimientos e informes para acompañar la operación comercial."]],
 result:"Más orden documental y operativo, con trazabilidad según el alcance configurado."
},
"Hotelería y turismo":{
 reality:"La operación de hotelería y turismo combina ingresos, gastos, compras, proveedores, consumos y presupuestos. Una lectura financiera ordenada ayuda a entender el desempeño de cada período.",
 focus:"La gestión administrativa detrás de cada servicio.",
 flow:[["Reuní ingresos y gastos","Clasificá los movimientos para consultar la actividad económica."],["Organizá proveedores y consumos","Mantené referencias de compras, servicios e inventarios utilizados."],["Compará presupuestos y resultados","Revisá lo previsto frente a los importes registrados y analizá diferencias."]],
 result:"Una lectura más clara del movimiento económico y de los recursos utilizados."
},
"Empresas de servicios":{
 reality:"En una empresa de servicios, la gestión pasa por clientes, contratos, proyectos, recursos, costos, facturación y cobranzas. Necesitás saber qué trabajo está en marcha y cómo impacta en los números.",
 focus:"De la relación con el cliente al análisis económico del servicio.",
 flow:[["Organizá clientes y contratos","Centralizá datos comerciales y compromisos de cada cliente."],["Seguí proyectos y presupuestos","Reuní tareas, importes previstos, costos y gastos por proyecto."],["Revisá facturación y cobranzas","Consultá comprobantes, saldos y seguimiento de pagos."]],
 result:"Más visibilidad sobre el trabajo comprometido, los costos y los cobros pendientes."
},
"Estudios contables":{
 reality:"Un estudio administra distintas empresas, regímenes, documentación y vencimientos al mismo tiempo. Separar la información por cliente y ordenar las tareas ayuda a priorizar el trabajo del equipo.",
 focus:"Una cartera organizada para trabajar empresa por empresa.",
 flow:[["Organizá la cartera","Mantené una ficha y documentación separada para cada empresa cliente."],["Priorizá vencimientos y tareas","Consultá fechas, pendientes y responsables para ordenar el trabajo."],["Reuní información contable y fiscal","Prepará consultas e informes por cliente, con referencias y revisión profesional."]],
 result:"Más orden para gestionar la cartera y dar seguimiento a los procesos de cada cliente."
},
"Corporaciones y PyMEs":{
 reality:"A medida que una organización crece, aparecen más áreas, responsables, permisos y circuitos. La información necesita mantenerse ordenada por empresa y función sin perder una visión general.",
 focus:"Una estructura modular que puede acompañar distintas escalas.",
 flow:[["Separá empresas y áreas","Organizá los espacios y la información según la estructura de la organización."],["Definí accesos y responsabilidades","Revisá roles y permisos para que cada persona trabaje con el alcance adecuado."],["Consultá procesos e indicadores","Reuní reportes operativos y financieros para seguir el negocio."]],
 result:"Una gestión más consistente entre equipos, con contexto para decidir y crecer."
},
"Educación y formación":{
 reality:"Institutos y centros de formación administran matrículas, cuotas, compras, proveedores, presupuestos e inventarios. La información se vuelve más útil cuando está ordenada y puede consultarse por área.",
 focus:"La administración de la institución, conectada en un mismo entorno.",
 flow:[["Organizá matrículas y cuotas","Centralizá la información administrativa de alumnos y conceptos de cobro según el circuito habilitado."],["Controlá compras y proveedores","Reuní pedidos, documentación y compromisos de pago."],["Revisá presupuestos e inventarios","Consultá recursos, activos y reportes para acompañar la planificación."]],
 result:"Más claridad para administrar recursos, compromisos y actividad institucional."
}
};
function escapeHtml(value){
 return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
window.renderNubentaIndustryExperience=function(data){
 const main=document.getElementById("mainContent");
 if(!main)return;
 const title=String(data.title||"Industrias");
 const story=industryStories[title]||{
  reality:data.description||"Organizá la información y los procesos de tu actividad en un entorno de gestión más claro.",
  focus:"Procesos administrativos y operativos organizados para tu actividad.",
  flow:[["Reuní la información","Organizá los datos y documentos relacionados con tu operación."],["Dale seguimiento al trabajo","Consultá movimientos, pendientes y responsabilidades."],["Revisá los resultados","Usá reportes para entender la actividad y definir prioridades."]],
  result:"Una referencia más clara para ordenar la gestión."
 };
 const features=(Array.isArray(data.features)?data.features:[]).slice(0,4);
 const pills=features.slice(0,3).map(item=>"<span>"+escapeHtml(item.title)+"</span>").join("");
 const featureCards=features.map((item,index)=>'<article class="industry-capability-card"><span class="industry-capability-icon">'+(item.icon||"✦")+'</span><small>ÁREA 0'+(index+1)+'</small><h3>'+escapeHtml(item.title)+'</h3><p>'+escapeHtml(item.description)+'</p></article>').join("");
 const flowCards=story.flow.map((step,index)=>'<article class="industry-flow-item"><span>0'+(index+1)+'</span><div><b>'+escapeHtml(step[0])+'</b><p>'+escapeHtml(step[1])+'</p></div><i aria-hidden="true">↗</i></article>').join("");
 const position=String(Number(data.index||0)+1).padStart(2,"0");
 const total=String(Number(data.total||11)).padStart(2,"0");
 main.innerHTML=
 '<section class="shell industry-experience-shell" aria-label="Soluciones NUBENTA para '+escapeHtml(title)+'">'+
  '<div class="industry-experience-meta"><div><span>NUBENTA</span><i>/</i><span>INDUSTRIAS</span><i>/</i><b>'+escapeHtml(title)+'</b></div><button type="button" class="industry-back-home" id="industryBackHome">← Volver al inicio</button></div>'+
  '<div class="industry-experience-layout">'+
   '<aside class="industry-light-card"><div class="industry-light-card-inner">'+
    '<div class="industry-card-header"><span class="industry-brand-mark">N</span><b>NUBENTA</b><small>SOLUCIONES POR INDUSTRIA</small></div>'+
    '<div class="industry-card-graphic"><div class="industry-card-halo industry-card-halo-one"></div><div class="industry-card-halo industry-card-halo-two"></div>'+
     '<div class="industry-card-orbit-node node-one"><span>↗</span><small>CONTROL</small></div><div class="industry-card-orbit-node node-two"><span>◈</span><small>PROCESOS</small></div><div class="industry-card-orbit-node node-three"><span>▦</span><small>GESTIÓN</small></div>'+
     '<div class="industry-card-core">'+(data.cardIcon||"◈")+'</div></div>'+
    '<div class="industry-card-copy"><small>UNA PLATAFORMA PARA</small><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(data.headline||data.description||"Gestión conectada para tu actividad.")+'</p></div>'+
    '<div class="industry-card-pills">'+pills+'</div>'+
    '<div class="industry-card-foot"><span>INDUSTRIA '+position+' / '+total+'</span><b>TODO CONECTADO</b></div>'+
   '</div></aside>'+
   '<section class="industry-story-panel" aria-label="Explicación de la solución">'+
    '<div class="industry-story-header"><div><span>EXPLORÁ LA PROPUESTA</span><b>'+escapeHtml(title)+'</b></div><div class="industry-story-status"><i></i> EXPERIENCIA INTERACTIVA</div></div>'+
    '<div class="industry-slider-viewport" data-industry-viewport><div class="industry-slider-track" data-industry-track>'+
     '<article class="industry-story-slide" data-industry-slide="0"><div class="industry-slide-kicker"><span>01</span> EL CONTEXTO DE TU ACTIVIDAD</div><h2>Una gestión que entiende cómo trabajás.</h2><p class="industry-slide-lead">'+escapeHtml(story.reality)+'</p><div class="industry-insight"><span class="industry-insight-icon">✦</span><div><small>EL FOCO DE NUBENTA</small><b>'+escapeHtml(story.focus)+'</b></div></div><div class="industry-context-tags">'+features.slice(0,3).map((item,n)=>'<span><i>0'+(n+1)+'</i>'+escapeHtml(item.title)+'</span>').join("")+'</div></article>'+
     '<article class="industry-story-slide" data-industry-slide="1" aria-hidden="true"><div class="industry-slide-kicker"><span>02</span> QUÉ PODÉS ORGANIZAR</div><h2>Las áreas clave, con una misma referencia.</h2><p class="industry-slide-lead">Explorá los procesos que podés ordenar en función de tu operación. La información se organiza para que cada equipo tenga más contexto al trabajar.</p><div class="industry-capability-grid">'+featureCards+'</div></article>'+
     '<article class="industry-story-slide" data-industry-slide="2" aria-hidden="true"><div class="industry-slide-kicker"><span>03</span> CÓMO SE CONECTA EL TRABAJO</div><h2>De la operación diaria a decisiones con más contexto.</h2><p class="industry-slide-lead">Un recorrido de gestión para reunir información, darle continuidad al proceso y revisar sus resultados.</p><div class="industry-flow-list">'+flowCards+'</div><div class="industry-result"><small>LO QUE GANÁS EN CLARIDAD</small><b>'+escapeHtml(story.result)+'</b></div></article>'+
    '</div></div>'+
    '<div class="industry-slider-controls"><button type="button" class="industry-control industry-control-prev" data-industry-prev aria-label="Ver explicación anterior"><span>←</span> Anterior</button><div class="industry-slider-pagination" aria-label="Páginas de explicación"><button type="button" data-industry-dot="0" aria-label="Ver explicación 1" aria-pressed="true"></button><button type="button" data-industry-dot="1" aria-label="Ver explicación 2" aria-pressed="false"></button><button type="button" data-industry-dot="2" aria-label="Ver explicación 3" aria-pressed="false"></button><span class="industry-slider-count" data-industry-count aria-live="polite">01 / 03</span></div><button type="button" class="industry-control industry-control-next" data-industry-next aria-label="Ver explicación siguiente">Siguiente <span>→</span></button></div>'+
    '<div class="industry-story-footer"><span>DESLIZÁ PARA EXPLORAR · 3 ETAPAS</span><a href="./app.html">Conocé NUBENTA <b>↗</b></a></div>'+
   '</section>'+
  '</div>'+
 '</section>';
 const track=main.querySelector("[data-industry-track]");
 const slides=[...main.querySelectorAll("[data-industry-slide]")];
 const dots=[...main.querySelectorAll("[data-industry-dot]")];
 const counter=main.querySelector("[data-industry-count]");
 const viewport=main.querySelector("[data-industry-viewport]");
 let active=0,pointerStart=null;
 const update=next=>{
  active=(next+slides.length)%slides.length;
  track.style.transform="translate3d(-"+(active*100)+"%,0,0)";
  slides.forEach((slide,index)=>slide.setAttribute("aria-hidden",String(index!==active)));
  dots.forEach((dot,index)=>dot.setAttribute("aria-pressed",String(index===active)));
  if(counter)counter.textContent=String(active+1).padStart(2,"0")+" / "+String(slides.length).padStart(2,"0");
  main.querySelector("[data-industry-prev]")?.classList.toggle("is-edge",active===0);
  main.querySelector("[data-industry-next]")?.classList.toggle("is-edge",active===slides.length-1);
 };
 main.querySelector("[data-industry-prev]")?.addEventListener("click",()=>update(active-1));
 main.querySelector("[data-industry-next]")?.addEventListener("click",()=>update(active+1));
 dots.forEach(dot=>dot.addEventListener("click",()=>update(Number(dot.dataset.industryDot))));
 viewport?.addEventListener("pointerdown",event=>{
  if(event.target.closest("a,button"))return;
  pointerStart={x:event.clientX,y:event.clientY};
 });
 viewport?.addEventListener("pointerup",event=>{
  if(!pointerStart)return;
  const deltaX=event.clientX-pointerStart.x,deltaY=event.clientY-pointerStart.y;
  pointerStart=null;
  if(Math.abs(deltaX)>45&&Math.abs(deltaX)>Math.abs(deltaY)*1.2)update(active+(deltaX<0?1:-1));
 });
 viewport?.addEventListener("pointercancel",()=>{pointerStart=null;});
 main.querySelector("#industryBackHome")?.addEventListener("click",()=>{location.href="./index.html";});
 const stage=main.querySelector(".industry-experience-shell");
 stage?.addEventListener("keydown",event=>{
  if(event.target.closest("button,a"))return;
  if(event.key==="ArrowRight"){event.preventDefault();update(active+1);}
  if(event.key==="ArrowLeft"){event.preventDefault();update(active-1);}
 });
};
})();