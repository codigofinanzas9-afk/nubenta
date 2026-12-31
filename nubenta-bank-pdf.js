(function(){
"use strict";
const PDF_VERSION="6.5.438";
const PDF_MODULE_URL="https://cdn.jsdelivr.net/npm/pdfjs-dist@"+PDF_VERSION+"/build/pdf.mjs";
const PDF_WORKER_URL="https://cdn.jsdelivr.net/npm/pdfjs-dist@"+PDF_VERSION+"/build/pdf.worker.mjs";
let pdfModulePromise=null;
let pendingImport=null;
const MAX_FILE_BYTES=25*1024*1024;
const MAX_PAGES=120;
const MAX_MOVEMENTS=2000;

function store(){return window.NUBENTA_BANK_TOOLS||null}
function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function normalized(value){return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}
function setStatus(message,kind){
 const el=document.getElementById("bankPdfStatus");
 if(el){el.textContent=message;el.dataset.kind=kind||"info"}
}
function currentYear(){
 const input=document.getElementById("bankPdfYear");
 return Number(input&&input.value)||new Date().getFullYear();
}
function loadPdfJs(){
 if(!pdfModulePromise){
  pdfModulePromise=import(PDF_MODULE_URL).then(lib=>{
   lib.GlobalWorkerOptions.workerSrc=PDF_WORKER_URL;
   return lib;
  }).catch(error=>{pdfModulePromise=null;throw error});
 }
 return pdfModulePromise;
}
function parseAmount(raw){
 let s=String(raw||"").trim().replace(/[\s$]/g,"");
 let negative=false;
 if(/^\(.*\)$/.test(s)){negative=true;s=s.slice(1,-1)}
 if(s.startsWith("-")||s.endsWith("-")){negative=true;s=s.startsWith("-")?s.slice(1):s.slice(0,-1)}
 if(s.startsWith("+"))s=s.slice(1);
 if(s.includes(",")&&s.includes(".")){
  if(s.lastIndexOf(",")>s.lastIndexOf("."))s=s.replace(/\./g,"").replace(",",".");
  else s=s.replace(/,/g,"");
 }else if(s.includes(",")){
  const p=s.split(",");
  s=p.length===2&&p[1].length<=2?p[0].replace(/\./g,"")+"."+p[1]:s.replace(/,/g,"");
 }else if(s.includes(".")){
  const p=s.split(".");
  if(!(p.length===2&&p[1].length===2))s=s.replace(/\./g,"");
 }
 const n=Number(s);
 if(!Number.isFinite(n))return null;
 return Math.round((negative?-n:n)*100)/100;
}
function parseDate(raw,year){
 const value=String(raw||"").trim();
 let m=value.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
 if(m)return isoDate(Number(m[1]),Number(m[2]),Number(m[3]));
 m=value.match(/^(\d{1,2})[/. -](\d{1,2})(?:[/. -](\d{2,4}))?$/);
 if(!m)return "";
 let y=m[3]?Number(m[3]):year;
 if(y<100)y+=2000;
 return isoDate(y,Number(m[2]),Number(m[1]));
}
function isoDate(y,m,d){
 const dt=new Date(Date.UTC(y,m-1,d));
 if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return "";
 return dt.toISOString().slice(0,10);
}
const DATE_RE=/\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[/. -]\d{1,2}(?:[/. -]\d{2,4})?)\b/;
const AMOUNT_RE=/-?\s*\(?\$?\s*(?:\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:,\d{2}|\.\d{2}))-?(?:\s*\))?/g;
function groupTextItems(items){
 const usable=items.filter(x=>x&&typeof x.str==="string"&&x.str.trim()).map(x=>({str:x.str.trim(),x:Number(x.transform&&x.transform[4])||0,y:Number(x.transform&&x.transform[5])||0}));
 usable.sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows=[];
 for(const item of usable){
  let row=rows.find(r=>Math.abs(r.y-item.y)<=2.5);
  if(!row){row={y:item.y,items:[]};rows.push(row)}
  row.items.push(item);
 }
 rows.forEach(r=>{r.items.sort((a,b)=>a.x-b.x);r.text=r.items.map(x=>x.str).join(" ").replace(/\s+/g," ").trim()});
 return rows.sort((a,b)=>b.y-a.y);
}
function columnHeader(rows){
 const header={};
 for(const row of rows){
  const n=normalized(row.text);
  if(!/fecha/.test(n)||!/(debito|credito|debe|haber|saldo|importe|monto|movimiento)/.test(n))continue;
  for(const item of row.items){
   const t=normalized(item.str);
   if(/debito|cargo|retiro|extraccion|debe/.test(t))header.debit=item.x;
   else if(/credito|abono|acreditacion|haber/.test(t))header.credit=item.x;
   else if(/saldo/.test(t))header.balance=item.x;
   else if(/importe|monto|valor/.test(t))header.amount=item.x;
  }
  if(header.debit!==undefined||header.credit!==undefined||header.amount!==undefined)break;
 }
 return header;
}
function moneyTokens(row){
 const items=[];
 for(const item of row.items){
  const raw=item.str.trim();
  if(/^-?\s*\(?\$?\s*\d[\d.,]*-?(?:\s*\))?$/.test(raw)&&(/[,.]\d{2}-?\)?$/.test(raw)||raw.includes("$")||raw.startsWith("-")||raw.startsWith("("))){
   const value=parseAmount(raw);
   if(value!==null)items.push({raw,x:item.x,value});
  }
 }
 if(items.length)return items;
 const textWithoutDate=row.text.replace(DATE_RE," ");
 const re=new RegExp(AMOUNT_RE.source,"g");
 let m;while((m=re.exec(textWithoutDate))!==null){
  const value=parseAmount(m[0]);
  if(value!==null)items.push({raw:m[0],x:null,value,index:m.index,approx:true});
 }
 return items;
}
function classifyDirection(row,token,header,tokens){
 const raw=String(token.raw||"");
 if(/^\s*-/.test(raw)||/^\s*\(/.test(raw))return "debit";
 if(header.debit!==undefined&&header.credit!==undefined&&token.x!==undefined&&token.x!==null){
  const debitDist=Math.abs(token.x-header.debit),creditDist=Math.abs(token.x-header.credit);
  if(debitDist<creditDist&&debitDist<85)return "debit";
  if(creditDist<debitDist&&creditDist<85)return "credit";
  if(header.balance!==undefined&&Math.abs(token.x-header.balance)<Math.min(debitDist,creditDist))return "balance";
 }
 const text=normalized(row.text);
 if(/debito|cargo|pago|compra|extraccion|retiro|comision|impuesto|retencion|transferencia enviada/.test(text))return "debit";
 if(/credito|abono|acreditacion|deposito|cobro|interes|transferencia recibida|transferencia entrante/.test(text))return "credit";
 if(tokens.length>=2){
  if(Math.abs(tokens[0].value)<0.005&&Math.abs(tokens[1].value)>0.005)return "credit";
  if(Math.abs(tokens[1].value)<0.005&&Math.abs(tokens[0].value)>0.005)return "debit";
 }
 return "unknown";
}
function parseTransactionLine(row,header,year,page){
 const dateMatch=row.text.match(DATE_RE);
 if(!dateMatch)return null;
 const date=parseDate(dateMatch[0],year);
 if(!date)return null;
 const label=normalized(row.text);
 if(/saldo anterior|saldo inicial|saldo final|saldo al cierre|totales del periodo|total de movimientos/.test(label))return null;
 const tokens=moneyTokens(row);
 if(!tokens.length)return null;
 let token=null,direction="unknown";
 const mapped=[];
 if(header.debit!==undefined&&header.credit!==undefined){
  for(const t of tokens){
   const d=Math.abs(t.x-header.debit),c=Math.abs(t.x-header.credit),b=header.balance===undefined?Infinity:Math.abs(t.x-header.balance);
   if(b<d&&b<c)continue;
   if(d<90&&d<c)mapped.push({token:t,direction:"debit",distance:d});
   else if(c<90&&c<d)mapped.push({token:t,direction:"credit",distance:c});
  }
 }
 if(mapped.length){
  const candidates=mapped.filter(x=>Math.abs(x.token.value)>0.005).sort((a,b)=>a.distance-b.distance);
  if(candidates.length){token=candidates[0].token;direction=candidates[0].direction}
 }
 if(!token&&header.debit!==undefined&&header.credit!==undefined&&tokens.length>=2){
  const first=tokens[0],second=tokens[1];
  if(tokens.length>=3&&Math.abs(first.value)>0.005){token=first;direction="debit"}
  else if(tokens.length>=3&&Math.abs(second.value)>0.005){token=second;direction="credit"}
  else if(Math.abs(first.value)<0.005&&Math.abs(second.value)>0.005){token=second;direction="credit"}
  else if(Math.abs(second.value)<0.005&&Math.abs(first.value)>0.005){token=first;direction="debit"}
 }
 if(!token){
  const nonzero=tokens.filter(t=>Math.abs(t.value)>0.005);
  if(!nonzero.length)return null;
  token=nonzero[0];
  direction=classifyDirection(row,token,header,tokens);
  if(direction==="balance")return null;
 }
 if(direction==="balance")return null;
 let amount=Math.abs(token.value);
 const explicitNegative=/^\s*-/.test(token.raw)||/^\s*\(/.test(token.raw);
 if(explicitNegative)amount=-amount;
 else if(direction==="debit")amount=-amount;
 const cleaned=row.text.replace(dateMatch[0]," ").replace(AMOUNT_RE," ").replace(/\s+/g," ").replace(/^[\s|:;·-]+|[\s|:;·-]+$/g,"").trim();
 let desc=cleaned.replace(/^\d{5,}\s+/,"").trim();
 if(!desc)desc="Movimiento bancario";
 return {date,desc,amount:Math.round(amount*100)/100,direction:direction==="unknown"?(explicitNegative?"debit":"unknown"):direction,directionUnknown:direction==="unknown"&&!explicitNegative,page};
}
async function extractPdf(file){
 const pdfjs=await loadPdfJs();
 const bytes=new Uint8Array(await file.arrayBuffer());
 const doc=await pdfjs.getDocument({data:bytes,useSystemFonts:true}).promise;
 if(doc.numPages>MAX_PAGES)throw new Error("El archivo supera el límite de "+MAX_PAGES+" páginas por importación.");
 const transactions=[];
 let textChars=0;
 for(let pageNo=1;pageNo<=doc.numPages;pageNo++){
  const page=await doc.getPage(pageNo);
  const content=await page.getTextContent();
  const rows=groupTextItems(content.items||[]);
  textChars+=rows.reduce((n,r)=>n+r.text.length,0);
  const header=columnHeader(rows);
  for(const row of rows){
   const tx=parseTransactionLine(row,header,currentYear(),pageNo);
   if(tx)transactions.push(tx);
  }
 }
 if(transactions.length>MAX_MOVEMENTS)throw new Error("El PDF contiene más de "+MAX_MOVEMENTS+" movimientos. Dividí el extracto en períodos más cortos.");
 if(textChars<20)throw new Error("Este PDF no contiene texto seleccionable. Puede ser un escaneo o una imagen. En esta versión necesitás un PDF con texto o exportar el extracto a CSV/Excel; el OCR para escaneos todavía no está habilitado.");
 if(!transactions.length)throw new Error("Pudimos leer el PDF, pero no reconocer movimientos con fecha e importe. Probá exportar el extracto en CSV/Excel o revisá el formato del banco.");
 return {transactions,pages:doc.numPages,textChars};
}
function normalizeDateForMatch(value){
 const raw=String(value||"").trim();
 if(/^\\d{4}-\\d{2}-\\d{2}$/.test(raw))return raw;
 return parseDate(raw,new Date().getFullYear());
}
function dateDistance(a,b){
 if(!a||!b)return 99;
 const x=Date.parse(normalizeDateForMatch(a)+"T00:00:00Z"),y=Date.parse(normalizeDateForMatch(b)+"T00:00:00Z");
 return Number.isFinite(x)&&Number.isFinite(y)?Math.abs(x-y)/86400000:99;
}
function descSimilarity(a,b){
 const A=new Set(normalized(a).split(" ").filter(x=>x.length>2)),B=new Set(normalized(b).split(" ").filter(x=>x.length>2));
 if(!A.size||!B.size)return 0;
 let same=0;A.forEach(x=>{if(B.has(x))same++});
 return same/Math.max(A.size,B.size);
}
function isInternalRow(row){
 const origin=normalized(row.origin);
 return origin.includes("contabilidad")||origin.includes("interno")||origin.includes("libro diario");
}
function findSuggestedMatch(tx,existing){
 const candidates=[];
 existing.forEach((row,index)=>{
  if(!isInternalRow(row)||row.done)return;
  const amount=Number(row.amount);
  if(!Number.isFinite(amount))return;
  const difference=Math.abs(Math.abs(amount)-Math.abs(tx.amount));
  if(difference>.01)return;
  const days=dateDistance(tx.date,row.date);
  if(days>5)return;
  const internalDirection=row.direction||((amount<0)?"debit":null);
  if(!tx.directionUnknown&&internalDirection&&Math.sign(amount)!==Math.sign(tx.amount)&&Math.abs(amount)>.005)return;
  const similarity=descSimilarity(tx.desc,row.desc);
  const score=(days===0?5:days<=1?4:days<=3?3:1)+(similarity>=.5?3:similarity>=.2?2:0);
  candidates.push({index,row,score,days,similarity});
 });
 candidates.sort((a,b)=>b.score-a.score);
 if(!candidates.length)return {status:"none"};
 if(candidates.length>1&&candidates[0].score===candidates[1].score)return {status:"ambiguous",count:candidates.length};
 return {status:"suggested",index:candidates[0].index,desc:candidates[0].row.desc,score:candidates[0].score,days:candidates[0].days};
}
function duplicateIn(rows,tx){
 const n=normalized(tx.desc);
 return rows.some(row=>normalized(row.origin)==="banco"&&row.date===tx.date&&Math.abs(Number(row.amount)-tx.amount)<.01&&descSimilarity(row.desc,n)>.85);
}
function makeId(){
 return window.crypto&&crypto.randomUUID?crypto.randomUUID():"bankpdf-"+Date.now()+"-"+Math.random().toString(36).slice(2,10);
}
function preparePreview(file,result){
 const existing=(store().get("bank",[])||[]);
 const seen=new Set();
 const movements=result.transactions.map((tx,index)=>{
  const key=tx.date+"|"+tx.amount.toFixed(2)+"|"+normalized(tx.desc);
  const duplicate=duplicateIn(existing,tx)||seen.has(key);
  seen.add(key);
  const suggestion=findSuggestedMatch(tx,existing);
  return {...tx,index,include:!duplicate,duplicate,suggestion};
 });
 pendingImport={fileName:file.name,pages:result.pages,movements};
 renderPreview();
 const count=movements.length,duplicates=movements.filter(x=>x.duplicate).length,suggested=movements.filter(x=>x.suggestion.status==="suggested").length,unknown=movements.filter(x=>x.directionUnknown).length;
 setStatus("Lectura terminada: "+count+" movimientos. "+suggested+" posibles coincidencias, "+duplicates+" posibles duplicados y "+unknown+" signos para revisar. No se modificó ningún registro.", "success");
}
function renderPreview(){
 const root=document.getElementById("bankPdfPreview");if(!root||!pendingImport)return;
 const rows=pendingImport.movements;
 const visible=rows;
 const selected=rows.filter(x=>x.include).length;
 const duplicates=rows.filter(x=>x.duplicate).length;
 const suggested=rows.filter(x=>x.suggestion.status==="suggested").length;
 const unknown=rows.filter(x=>x.directionUnknown).length;
 const rowHtml=visible.map(tx=>{
  const status=tx.duplicate?'<span class="bank-pdf-label danger">Posible duplicado</span>':tx.directionUnknown?'<span class="bank-pdf-label warn">Revisar signo</span>':tx.suggestion.status==="suggested"?'<span class="bank-pdf-label">Coincidencia sugerida</span>':tx.suggestion.status==="ambiguous"?'<span class="bank-pdf-label warn">Varias opciones</span>':'<span class="bank-pdf-label warn">Sin coincidencia</span>';
  const suggestion=tx.suggestion.status==="suggested"?esc(tx.suggestion.desc):tx.suggestion.status==="ambiguous"?"Hay más de un registro posible":"Se revisará después de importar";
  return '<tr class="'+(tx.duplicate?'is-duplicate':tx.directionUnknown?'is-unknown':'')+'"><td><input type="checkbox" data-bank-pdf-include="'+tx.index+'" '+ (tx.include?'checked':'')+' aria-label="Incluir movimiento"></td><td>'+esc(tx.date)+'</td><td>'+esc(tx.desc)+'</td><td><b>'+esc(Number(tx.amount).toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2}))+'</b>'+(tx.directionUnknown?'<select class="bank-pdf-direction" data-bank-pdf-direction="'+tx.index+'" aria-label="Tipo de movimiento"><option value="">Elegí signo</option><option value="credit">Crédito (+)</option><option value="debit">Débito (−)</option></select>':'')+'</td><td>'+status+'</td><td class="bank-pdf-match-cell"><b>'+ (tx.suggestion.status==="suggested"?"Registro interno sugerido":"Resultado") +'</b>'+suggestion+'</td></tr>';
 }).join("");
 root.innerHTML = `<div class="bank-pdf-preview-card"><div class="bank-pdf-preview-head"><div><b>${esc(pendingImport.fileName)}</b><small>${rows.length} movimientos · ${pendingImport.pages} páginas · vista previa sin guardar</small></div><div class="bank-pdf-stats"><span>${selected} para importar</span><span>${suggested} sugerencias</span><span>${duplicates} duplicados</span></div></div><div class="bank-pdf-table-wrap"><table class="bank-pdf-table"><thead><tr><th>Incluir</th><th>Fecha</th><th>Movimiento</th><th>Importe</th><th>Estado</th><th>Cruce sugerido</th></tr></thead><tbody>${rowHtml}</tbody></table></div><div class="bank-pdf-preview-foot"><p>${unknown} movimiento(s) necesitan confirmar el signo. Los posibles duplicados quedan desmarcados; podés incluirlos si confirmás que son operaciones distintas. Las coincidencias todavía no están confirmadas.</p><div class="actions"><button type="button" class="btn secondary" id="bankPdfCancel">Cancelar</button><button type="button" class="btn" id="bankPdfConfirm">Incorporar ${selected} movimientos</button></div></div></div>`;
 root.querySelectorAll("[data-bank-pdf-include]").forEach(input=>input.addEventListener("change",()=>{
  const item=rows[Number(input.dataset.bankPdfInclude)];if(item)item.include=input.checked;
  renderPreview();
 }));
 root.querySelectorAll("[data-bank-pdf-direction]").forEach(select=>select.addEventListener("change",()=>{
  const item=rows[Number(select.dataset.bankPdfDirection)];
  if(item&&select.value){
   item.amount=Math.abs(item.amount)*(select.value==="debit"?-1:1);item.direction=select.value;item.directionUnknown=false;
   const api=store(),existing=api?(api.get("bank",[])||[]):[];
   item.suggestion=findSuggestedMatch(item,existing);
  }
  renderPreview();
 }));
}
async function readFile(file){
 if(!file)return;
 if(!/\.pdf$/i.test(file.name)&&file.type!=="application/pdf"){setStatus("Elegí un archivo PDF del banco.", "error");return}
 if(file.size>MAX_FILE_BYTES){setStatus("El archivo supera 25 MB. Descargá el extracto por períodos más cortos.", "error");return}
 if(file.size===0){setStatus("El archivo está vacío.", "error");return}
 pendingImport=null;const preview=document.getElementById("bankPdfPreview");if(preview)preview.innerHTML="";
 setStatus("Abriendo PDF y leyendo movimientos…", "busy");
 try{
  const result=await extractPdf(file);
  preparePreview(file,result);
 }catch(error){
  const message=String(error&&error.message||error);
  if(/password|encrypted/i.test(message))setStatus("El PDF está protegido con contraseña. Descargá una copia sin contraseña desde el banco.", "error");
  else setStatus(message||"No se pudo leer el PDF.", "error");
 }
}
function confirmImport(){
 const api=store();if(!api){setStatus("No está disponible el espacio de almacenamiento de NUBENTA.", "error");return}
 if(!pendingImport)return;
 const selected=pendingImport.movements.filter(x=>x.include);
 if(!selected.length){setStatus("No hay movimientos seleccionados para incorporar.", "error");return}
 const unknown=selected.filter(x=>x.directionUnknown);
 if(unknown.length){setStatus("Antes de importar, indicá si cada importe sin signo es un crédito o un débito.", "error");return}
 const oldRows=api.get("bank",[])||[];
 const importId=makeId(),now=new Date().toISOString();
 const added=selected.map(tx=>({
  id:makeId(),date:tx.date,desc:tx.desc,amount:tx.amount,origin:"Banco",done:false,
  source:"PDF",sourceFile:pendingImport.fileName,pdfImportId:importId,pdfPage:tx.page,
  directionUnknown:!!tx.directionUnknown,
  matchStatus:tx.suggestion.status,
  suggestedMatchIndex:tx.suggestion.status==="suggested"?tx.suggestion.index:null,
  suggestedMatchDescription:tx.suggestion.status==="suggested"?tx.suggestion.desc:"",
  createdAt:now
 }));
 const nextRows=oldRows.concat(added);
 if(api.set("bank",nextRows)===false){setStatus("NUBENTA no pudo guardar los movimientos. Revisá permisos y conexión.", "error");return}
 const history=api.get("bank_pdf_imports",[])||[];
 history.push({id:importId,fileName:pendingImport.fileName,importedAt:now,items:added.length,suggested:added.filter(x=>x.matchStatus==="suggested").length,duplicatesSkipped:pendingImport.movements.filter(x=>x.duplicate&&!x.include).length,pages:pendingImport.pages});
 if(api.set("bank_pdf_imports",history.slice(-40))===false){setStatus("Los movimientos se incorporaron, pero no se pudo guardar el historial del archivo.", "error");}
 pendingImport=null;
 const p=document.getElementById("bankPdfPreview");if(p)p.innerHTML="";
 api.refresh();
 api.toast("Se incorporaron "+added.length+" movimientos del PDF. Revisá las coincidencias sugeridas antes de conciliarlas.");
}
function confirmSuggestedMatch(index){
 const api=store();if(!api)return;
 const rows=api.get("bank",[])||[],row=rows[index];
 if(!row||row.done||row.matchStatus!=="suggested"||!Number.isInteger(row.suggestedMatchIndex)){api.toast("No hay una coincidencia sugerida disponible para confirmar.");return}
 const counterpart=rows[row.suggestedMatchIndex];
 if(!counterpart||!isInternalRow(counterpart)||counterpart.done){api.toast("El registro sugerido ya no está disponible. Revisá el movimiento manualmente.");return}
 row.done=true;row.matchStatus="confirmed";row.matchedWith=counterpart.id||null;row.confirmedAt=new Date().toISOString();
 counterpart.done=true;counterpart.matchedWith=row.id||null;counterpart.matchStatus="confirmed";counterpart.confirmedAt=row.confirmedAt;
 if(api.set("bank",rows)===false){api.toast("No se pudo guardar la conciliación.");return}
 api.refresh();api.toast("Coincidencia confirmada. Los dos movimientos quedaron conciliados.");
}
function flipStoredSign(index){
 const api=store();if(!api)return;
 const rows=api.get("bank",[])||[],row=rows[index];
 if(!row||!row.directionUnknown||row.done)return;
 row.amount=-Number(row.amount);row.directionUnknown=false;row.direction=row.amount<0?"debit":"credit";row.matchStatus="pending";
 if(api.set("bank",rows)===false){api.toast("No se pudo actualizar el signo.");return}
 api.refresh();api.toast("Signo actualizado. Volvé a revisar la coincidencia.");
}
function bind(){
 document.addEventListener("click",event=>{
  if(event.target.closest("#bankPdfBtn")){document.getElementById("bankPdfFile")?.click();return}
  if(event.target.closest("#bankPdfCancel")){pendingImport=null;const p=document.getElementById("bankPdfPreview");if(p)p.innerHTML="";setStatus("Vista previa cancelada. No se guardó ningún movimiento.","info");return}
  if(event.target.closest("#bankPdfConfirm")){confirmImport();return}
  const match=event.target.closest("[data-bank-match]");if(match){confirmSuggestedMatch(Number(match.dataset.bankMatch));return}
  const flip=event.target.closest("[data-bank-sign]");if(flip){flipStoredSign(Number(flip.dataset.bankSign));return}
 });
 document.addEventListener("change",event=>{
  if(event.target&&event.target.id==="bankPdfFile"){const file=event.target.files&&event.target.files[0];readFile(file);event.target.value="";}
 });
 document.addEventListener("dragover",event=>{
  const drop=event.target.closest&&event.target.closest("#bankPdfDrop");if(drop){event.preventDefault();drop.classList.add("is-over")}
 });
 document.addEventListener("dragleave",event=>{
  const drop=event.target.closest&&event.target.closest("#bankPdfDrop");if(drop)drop.classList.remove("is-over")
 });
 document.addEventListener("drop",event=>{
  const drop=event.target.closest&&event.target.closest("#bankPdfDrop");if(!drop)return;
  event.preventDefault();drop.classList.remove("is-over");readFile(event.dataTransfer&&event.dataTransfer.files&&event.dataTransfer.files[0]);
 });
}
window.NUBENTA_BANK_PDF_UTILS={parseAmount,parseDate,groupTextItems,columnHeader,parseTransactionLine,findSuggestedMatch,duplicateIn};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();