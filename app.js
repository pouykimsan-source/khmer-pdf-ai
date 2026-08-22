import * as pdfjsLib from "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/build/pdf.min.mjs";
pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/build/pdf.worker.min.mjs";

const $=id=>document.getElementById(id);
const state={pdf:null,pages:0,voices:[],usedEngine:"—",pageTexts:[],quality:0};

function setStatus(t,p=null){$("status").textContent=t;if(p!==null)$("bar").style.width=Math.max(0,Math.min(100,p))+"%"}
function normalize(s){return (s||"").normalize("NFC").replace(/\u00A0/g," ").replace(/\r/g,"").replace(/[ \t]+$/gm,"").replace(/\n{3,}/g,"\n\n").trim()}
function stats(){
 const t=$("textOutput").value;
 $("chars").textContent=t.length.toLocaleString();
 $("pages").textContent=state.pages;
 $("usedEngine").textContent=state.usedEngine;
 const q=measureKhmerQuality(t);
 $("finalQuality").textContent=q.score+"%";
}
$("textOutput").addEventListener("input",stats);

function measureKhmerQuality(text){
 const t=text||"";
 const kh=(t.match(/[\u1780-\u17FF]/g)||[]).length;
 const brokenBefore=(t.match(/[\u1780-\u17B3]\s+[\u17B6-\u17D3]/gu)||[]).length;
 const brokenCoeng1=(t.match(/\u17D2\s+[\u1780-\u17A2]/gu)||[]).length;
 const brokenCoeng2=(t.match(/[\u1780-\u17A2]\s+\u17D2/gu)||[]).length;
 const isolated=(t.match(/(?:^|[\s\n])[\u17B6-\u17D3](?=$|[\s\n])/gu)||[]).length;
 const replacement=(t.match(/\uFFFD/g)||[]).length;
 const latinNoise=(t.match(/[A-Za-z]{2,}/g)||[]).length;
 const penalty=brokenBefore*2.2+brokenCoeng1*3+brokenCoeng2*3+isolated*4+replacement*8;
 let score=kh<20?Math.max(20,80-penalty):Math.max(0,100-(penalty/Math.max(1,kh))*1600);
 score=Math.round(Math.min(100,score));
 return {score,broken:brokenBefore+brokenCoeng1+brokenCoeng2+isolated,replacement,latinNoise,kh};
}

function updateQuality(text){
 const q=measureKhmerQuality(text);state.quality=q.score;
 $("qualityScore").textContent=q.score+"%";
 if(q.score>=92){$("qualityNote").textContent="✓ Text layer មើលទៅស្អាត។ អាចប្រើ Unicode text ដោយផ្ទាល់។";$("qualityNote").className="note ok"}
 else if(q.score>=75){$("qualityNote").textContent=`⚠ មាន Khmer spacing/combining anomalies ប្រហែល ${q.broken} កន្លែង។ Auto Best អាចប្តូរទៅ OCR។`;$("qualityNote").className="note warn"}
 else{$("qualityNote").textContent=`⚠ Text layer ខូចខ្លាំង (${q.broken} anomalies) — គួរប្រើ OCR 300 DPI។`;$("qualityNote").className="note warn"}
 return q;
}

function khmerRepair(text){
 let s=normalize(text);
 // Remove spaces before Khmer dependent vowels, signs and coeng.
 s=s.replace(/([\u1780-\u17B3])[\u0020\t]+([\u17B6-\u17D3])/gu,"$1$2");
 // Coeng must attach to the consonant before and after it.
 s=s.replace(/([\u1780-\u17A2])[\u0020\t]*(\u17D2)[\u0020\t]*([\u1780-\u17A2])/gu,"$1$2$3");
 // Khmer combining mark should not be isolated from preceding Khmer cluster.
 s=s.replace(/([\u1780-\u17FF])[\u0020\t]+([\u17B6-\u17D1\u17D3])/gu,"$1$2");
 // Remove spaces immediately before Khmer punctuation.
 s=s.replace(/[ \t]+([។៕៖ៗ៘])/gu,"$1");
 // Normalize repeated spaces while preserving line structure.
 s=s.replace(/[ \t]{2,}/g," ");
 // Repair OCR-style line splits where a Khmer combining mark was pushed to next line.
 s=s.replace(/([\u1780-\u17FF])\n([\u17B6-\u17D3])/gu,"$1$2");
 return normalize(s);
}
$("repairBtn").onclick=()=>{$("textOutput").value=khmerRepair($("textOutput").value);updateQuality($("textOutput").value);stats()};

async function renderPage(page,dpi=150){
 const scale=dpi/72;
 const v=page.getViewport({scale});
 const c=document.createElement("canvas");c.width=Math.ceil(v.width);c.height=Math.ceil(v.height);
 const ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
 await page.render({canvasContext:ctx,viewport:v}).promise;
 return c;
}
async function showPreview(pdf){
 const wrap=$("preview");wrap.innerHTML="";
 for(let i=1;i<=Math.min(4,pdf.numPages);i++){const page=await pdf.getPage(i),c=await renderPage(page,45);wrap.appendChild(c)}
}

function textItemsToLines(items){
 const data=items.filter(x=>"str" in x && x.str!==undefined).map(x=>({
  text:x.str,x:x.transform?.[4]||0,y:x.transform?.[5]||0,w:x.width||0,h:Math.max(6,Math.abs(x.transform?.[3]||10))
 }));
 data.sort((a,b)=>Math.abs(b.y-a.y)>2.5?b.y-a.y:a.x-b.x);
 const lines=[];
 for(const it of data){
  let ln=lines.find(l=>Math.abs(l.y-it.y)<=Math.max(2,it.h*.28));
  if(!ln){ln={y:it.y,items:[]};lines.push(ln)}
  ln.items.push(it);
 }
 lines.sort((a,b)=>b.y-a.y);
 return lines.map(l=>{
  l.items.sort((a,b)=>a.x-b.x);
  let out="",prev=null;
  for(const it of l.items){
   if(prev){
    const gap=it.x-(prev.x+prev.w);
    // Do NOT insert a space before Khmer combining marks.
    const startsMark=/^[\u17B6-\u17D3]/u.test(it.text);
    if(!startsMark && gap>Math.max(3,(prev.h||10)*.30)) out+=" ";
   }
   out+=it.text;prev=it;
  }
  return out.normalize("NFC").trimEnd();
 }).filter(Boolean);
}

async function extractTextLayer(pdf){
 const pageTexts=[];
 for(let i=1;i<=pdf.numPages;i++){
  setStatus(`កំពុងពិនិត្យ Unicode text ${i}/${pdf.numPages}…`,(i/pdf.numPages)*88);
  const page=await pdf.getPage(i),tc=await page.getTextContent({includeMarkedContent:true});
  pageTexts.push(khmerRepair(textItemsToLines(tc.items).join("\n")));
 }
 return {text:normalize(pageTexts.join("\n\n")),pageTexts};
}

function preprocess(c,mode){
 if(mode==="none")return c;
 const ctx=c.getContext("2d",{willReadFrequently:true}),im=ctx.getImageData(0,0,c.width,c.height),d=im.data;
 for(let i=0;i<d.length;i+=4){
  let g=.299*d[i]+.587*d[i+1]+.114*d[i+2];
  if(mode==="gentle")g=Math.max(0,Math.min(255,(g-128)*1.20+128));
  else if(mode==="bw")g=g>180?255:0;
  d[i]=d[i+1]=d[i+2]=g;
 }
 ctx.putImageData(im,0,0);return c;
}

async function localOCR(pdf){
 const dpi=parseInt($("dpi").value),psm=$("psm").value,prep=$("prep").value,pageTexts=[];
 const worker=await Tesseract.createWorker("khm+eng",1,{logger:m=>{
  if(m.status==="recognizing text")setStatus(`Khmer OCR ${Math.round((m.progress||0)*100)}%`);
 }});
 await worker.setParameters({tessedit_pageseg_mode:psm,preserve_interword_spaces:"1",user_defined_dpi:String(dpi)});
 try{
  for(let i=1;i<=pdf.numPages;i++){
   setStatus(`OCR 300 DPI ទំព័រ ${i}/${pdf.numPages}…`,((i-1)/pdf.numPages)*95);
   let c=await renderPage(await pdf.getPage(i),dpi);c=preprocess(c,prep);
   const r=await worker.recognize(c);
   pageTexts.push(khmerRepair(r.data.text));
   c.width=1;c.height=1;
  }
 }finally{await worker.terminate()}
 return {text:normalize(pageTexts.join("\n\n")),pageTexts};
}

function canvasToBase64JPEG(c,quality=.92){return c.toDataURL("image/jpeg",quality).split(",")[1]}
async function visionOCR(pdf){
 const key=$("visionKey").value.trim()||sessionStorage.getItem("visionKey")||"";
 if(!key)throw new Error("សូមបញ្ចូល Google Vision API Key ជាមុន។");
 const dpi=parseInt($("dpi").value),pageTexts=[];
 for(let i=1;i<=pdf.numPages;i++){
  setStatus(`Google Vision OCR ទំព័រ ${i}/${pdf.numPages}…`,((i-1)/pdf.numPages)*95);
  let c=await renderPage(await pdf.getPage(i),dpi);
  const body={requests:[{image:{content:canvasToBase64JPEG(c,.94)},features:[{type:"DOCUMENT_TEXT_DETECTION"}],imageContext:{languageHints:["km","en"]}}]};
  const r=await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!r.ok)throw new Error(`Google Vision ${r.status}: ${await r.text()}`);
  const data=await r.json(),resp=data.responses?.[0];
  if(resp?.error)throw new Error(resp.error.message||"Vision OCR error");
  pageTexts.push(khmerRepair(resp?.fullTextAnnotation?.text||resp?.textAnnotations?.[0]?.description||""));
  c.width=1;c.height=1;
 }
 return {text:normalize(pageTexts.join("\n\n")),pageTexts};
}

$("rememberVisionBtn").onclick=()=>{const k=$("visionKey").value.trim();if(k){sessionStorage.setItem("visionKey",k);$("visionStatus").textContent="✓ Key បានរក្សាទុកក្នុង session នេះ។";$("visionStatus").className="note ok"}};
$("clearVisionBtn").onclick=()=>{$("visionKey").value="";sessionStorage.removeItem("visionKey");$("visionStatus").textContent="Key ត្រូវបានលុប។"};

$("processBtn").onclick=async()=>{
 const file=$("pdfFile").files[0];if(!file){setStatus("សូមជ្រើស PDF ជាមុន។",0);return}
 $("processBtn").disabled=true;
 try{
  const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;state.pdf=pdf;state.pages=pdf.numPages;await showPreview(pdf);
  const engine=$("engine").value;let result,used="";
  if(engine==="text"){result=await extractTextLayer(pdf);used="Text"}
  else if(engine==="localocr"){result=await localOCR(pdf);used="Local OCR"}
  else if(engine==="vision"){result=await visionOCR(pdf);used="Google Vision"}
  else{
   const textResult=await extractTextLayer(pdf),q=updateQuality(textResult.text);
   const hasVision=Boolean($("visionKey").value.trim()||sessionStorage.getItem("visionKey"));
   // Difficult Khmer PDFs like the supplied sample frequently have broken text maps.
   // Use OCR aggressively unless the text layer is genuinely clean.
   if(q.score>=94 && q.broken<=3){result=textResult;used="Text (clean)"}
   else if(hasVision){setStatus("Text layer មានបញ្ហា — ប្តូរទៅ Google Vision OCR…",8);result=await visionOCR(pdf);used="Google Vision (Auto)"}
   else{setStatus("Text layer មានបញ្ហា — ប្តូរទៅ Khmer OCR 300 DPI…",8);result=await localOCR(pdf);used="Local OCR (Auto)"}
  }
  state.pageTexts=result.pageTexts;state.usedEngine=used;
  $("textOutput").value=result.text;updateQuality(result.text);stats();
  setStatus(`រួចរាល់ • ${pdf.numPages} ទំព័រ • ${used}`,100);
 }catch(e){console.error(e);setStatus("មានបញ្ហា៖ "+(e.message||e),0)}
 finally{$("processBtn").disabled=false}
};

$("clearBtn").onclick=()=>{
 speechSynthesis.cancel();$("pdfFile").value="";$("textOutput").value="";
 $("preview").innerHTML='<span class="note">Preview នឹងបង្ហាញនៅទីនេះ។</span>';
 state.pdf=null;state.pages=0;state.pageTexts=[];state.usedEngine="—";updateQuality("");stats();setStatus("សូមជ្រើស PDF។",0);
};

function downloadBlob(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
$("copyBtn").onclick=()=>navigator.clipboard.writeText($("textOutput").value);
$("txtBtn").onclick=()=>downloadBlob(new Blob([$("textOutput").value],{type:"text/plain;charset=utf-8"}),"khmer-clean-text.txt");

async function editableWord(){
 const text=$("textOutput").value.trim();if(!text)return;
 const {Document,Packer,Paragraph,TextRun,AlignmentType}=window.docx;
 const children=[];
 const pages=state.pageTexts.length?state.pageTexts:[text];
 pages.forEach((pageText,pi)=>{
  const lines=pageText.split("\n");
  for(const line of lines){
   const trimmed=line.trimEnd();
   const isHeading=trimmed.length>0 && trimmed.length<55 && !/[។៕]$/.test(trimmed);
   children.push(new Paragraph({
    children:[new TextRun({text:trimmed||" ",font:"Khmer OS Siemreap",size:isHeading?26:24,bold:isHeading})],
    alignment:isHeading?AlignmentType.LEFT:AlignmentType.JUSTIFIED,
    spacing:{after:isHeading?100:40,line:340},
    pageBreakBefore:false
   }));
  }
  if(pi<pages.length-1)children.push(new Paragraph({pageBreakBefore:true,children:[new TextRun({text:" "})]}));
 });
 const doc=new Document({sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:720,right:720,bottom:720,left:720}}},children}]});
 downloadBlob(await Packer.toBlob(doc),"khmer-editable-clean-v4.docx");
}
$("editableWordBtn").onclick=editableWord;$("mobileWord").onclick=editableWord;

$("visualWordBtn").onclick=async()=>{
 if(!state.pdf)return;
 const {Document,Packer,Paragraph,ImageRun}=window.docx;const children=[];
 for(let i=1;i<=state.pdf.numPages;i++){
  setStatus(`Original-Look Word ${i}/${state.pdf.numPages}…`,(i/state.pdf.numPages)*96);
  const c=await renderPage(await state.pdf.getPage(i),150);
  const data=await (await fetch(c.toDataURL("image/jpeg",.95))).arrayBuffer();
  const ratio=c.height/c.width,width=720,height=Math.round(width*ratio);
  children.push(new Paragraph({pageBreakBefore:i>1,children:[new ImageRun({data,transformation:{width,height}})]}));
  c.width=1;c.height=1;
 }
 const doc=new Document({sections:[{properties:{page:{size:{width:12240,height:15840},margin:{top:200,right:200,bottom:200,left:200}}},children}]});
 downloadBlob(await Packer.toBlob(doc),"khmer-original-look-v4.docx");setStatus("Original-Look Word រួចរាល់។",100);
};

function loadVoices(){
 const vs=speechSynthesis.getVoices();state.voices=vs;
 const kh=vs.filter(v=>/^km(-|_)/i.test(v.lang)||/khmer/i.test(v.name)),list=kh.length?kh:vs,sel=$("voiceSelect");sel.innerHTML="";
 list.forEach(v=>{const o=document.createElement("option");o.value=vs.indexOf(v);o.textContent=`${v.name} — ${v.lang}`;sel.appendChild(o)});
 $("voiceHint").textContent=kh.length?"✓ បានរកឃើញ Khmer voice ក្នុងឧបករណ៍។":"⚠ ឧបករណ៍នេះមិនមាន Khmer browser voice ច្បាស់។ សូមប្រើ Neural Voice ខាងក្រោម។";
 $("voiceHint").className="note "+(kh.length?"ok":"warn");
}
loadVoices();if("onvoiceschanged" in speechSynthesis)speechSynthesis.onvoiceschanged=loadVoices;
function speak(text){
 text=(text||"").trim();if(!text)return;speechSynthesis.cancel();
 const v=state.voices[parseInt($("voiceSelect").value)]||state.voices.find(x=>/^km/i.test(x.lang));
 const parts=text.match(/[\s\S]{1,650}(?:[។៕!?\n]|$)/g)||[text];
 for(const p of parts){const u=new SpeechSynthesisUtterance(p.trim());u.lang="km-KH";if(v)u.voice=v;u.rate=parseFloat($("rate").value);u.pitch=1;speechSynthesis.speak(u)}
}
$("speakBtn").onclick=()=>speak($("textOutput").value);$("mobileRead").onclick=()=>$("speakBtn").click();
$("pauseBtn").onclick=()=>speechSynthesis.paused?speechSynthesis.resume():speechSynthesis.pause();$("stopBtn").onclick=()=>speechSynthesis.cancel();

function xmlEscape(s){return s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}
async function azureTTS(save){
 const text=$("textOutput").value.trim(),region=$("azureRegion").value.trim(),key=$("azureKey").value.trim(),voice=$("azureVoice").value;
 if(!text||!region||!key){$("azureStatus").textContent="សូមបញ្ចូល Text, Region និង Azure Speech Key។";return}
 try{
  $("azureStatus").textContent="កំពុងបង្កើត Khmer Neural Voice…";
  const ssml=`<speak version="1.0" xml:lang="km-KH"><voice name="${voice}"><prosody rate="-10%" pitch="0%">${xmlEscape(text.slice(0,12000))}</prosody></voice></speak>`;
  const r=await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,{method:"POST",headers:{"Ocp-Apim-Subscription-Key":key,"Content-Type":"application/ssml+xml","X-Microsoft-OutputFormat":"audio-24khz-48kbitrate-mono-mp3","User-Agent":"KhmerPDFAI-v4"},body:ssml});
  if(!r.ok)throw new Error(`Azure ${r.status}: ${await r.text()}`);
  const blob=await r.blob();
  if(save)downloadBlob(blob,voice.includes("Sreymom")?"khmer-sreymom-v4.mp3":"khmer-piseth-v4.mp3");
  else{const url=URL.createObjectURL(blob),a=new Audio(url);a.onended=()=>URL.revokeObjectURL(url);a.play()}
  $("azureStatus").textContent="✓ សម្លេងរួចរាល់។";
 }catch(e){console.error(e);$("azureStatus").textContent="មានបញ្ហា៖ "+e.message}
}
$("testVoiceBtn").onclick=()=>azureTTS(false);$("mp3Btn").onclick=()=>azureTTS(true);

updateQuality("");stats();
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
