/* Portal de clientes. La clave de abajo es la pública: quién ve qué lo deciden las reglas de la base. */
const URL_SB="https://sokiccrqudnrdapeavwo.supabase.co", CLAVE="sb_publishable_nXI6d5dpiYFTB44EulXAfg__GUHbQek";
const MES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"],COL=["#5E4B37","#8B7355","#DCCFC0","#EDE5DB"];
const NAV=[["cal","Calendario"],["arch","Archivos"],["fact","Facturas"],["docs","Documentos"],["notas","Notas"]];
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hoy=new Date().toLocaleDateString("sv-SE"),corta=f=>+f.slice(8,10)+" "+MES[+f.slice(5,7)-1].slice(0,3),nom=m=>MES[+m.slice(5)-1]+" "+m.slice(0,4);
let ruta=[],sesion=null,empresas=[],E=null,D=null,vista="cal",mes=hoy.slice(0,7),hoja=[];

/* ---- sesión ---- */
const guarda=s=>{sesion=s;s?localStorage.setItem("az-sesion",JSON.stringify(s)):localStorage.removeItem("az-sesion")};
async function renueva(){
  const r=await fetch(URL_SB+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:CLAVE,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:sesion.r})});
  if(!r.ok){salir();throw new Error("La sesión ha caducado")}
  const j=await r.json();guarda({t:j.access_token,r:j.refresh_token,h:Date.now()+j.expires_in*1000});
}
async function api(ruta,op={}){
  if(Date.now()>sesion.h-60000)await renueva();
  const r=await fetch(URL_SB+ruta,{...op,headers:{apikey:CLAVE,Authorization:"Bearer "+sesion.t,...(op.headers||{})}});
  if(!r.ok)throw new Error("No se ha podido completar ("+r.status+")");
  const x=await r.text();return x?JSON.parse(x):null;
}
const pide=(ruta,cuerpo,metodo="POST")=>api(ruta,{method:metodo,headers:{"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(cuerpo)});
function salir(){guarda(null);$("#app").hidden=true;$("#login").hidden=false;$("#f").hidden=false;$("#fn").hidden=true;$("#clave").value=""}
function pideNueva(){$("#app").hidden=true;$("#login").hidden=false;$("#f").hidden=true;$("#fn").hidden=false;$("#aviso").textContent="";$("#nueva").focus()}

/* ---- datos ---- */
async function todo(ruta){
  let l=[],t;
  do{t=await api(ruta+"&limit=1000&offset="+l.length);l=l.concat(t)}while(t.length==1000);
  return l;
}
async function carga(){
  const f="?empresa_id=eq."+E.id;
  const [piezas,archivos,notas]=await Promise.all([todo("/rest/v1/piezas"+f+"&order=fecha,id"),todo("/rest/v1/archivos"+f+"&order=id"),todo("/rest/v1/notas"+f+"&order=creada.desc")]);
  archivos.forEach(a=>{try{a.x=JSON.parse(a.detalle)}catch(e){a.x={}}if(typeof a.x!="object"||!a.x)a.x={}});
  const rutas=[...piezas.map(p=>p.portada),...archivos.flatMap(a=>[a.ruta,a.seccion=="archivos"||a.del_cliente?null:a.ruta+".jpg"])].filter(Boolean);
  const url={};
  if(rutas.length)(await pide2("/storage/v1/object/sign/portal",{expiresIn:3600,paths:rutas})).forEach(x=>{if(x.signedURL)url[x.path]=URL_SB+"/storage/v1"+x.signedURL});
  const cuenta={};piezas.forEach(p=>{if(p.pilar)cuenta[p.pilar]=(cuenta[p.pilar]||0)+1});
  D={piezas,archivos,notas,url,pilares:Object.keys(cuenta).sort((a,b)=>cuenta[b]-cuenta[a])};
}
const pide2=(ruta,cuerpo)=>api(ruta,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(cuerpo)});

/* ---- vistas: mismas secciones, carpetas y orden que el panel ---- */
const abre=x=>hoja.push(x)-1;
const cab=(rot,extra="")=>`<div class="cab"><div><div class="rot">${rot}</div><h1>${esc(E.nombre)}</h1></div>${extra}</div>`;
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
const TIPO={reel:"Reels",carrusel:"Carruseles",story:"Stories"},TIPOS=["Reels","Carruseles","Stories","Covers","Fotos","Brutos","Otros"],FIJOS=["Reels","Carruseles","Stories"];
const APARTADOS=["Briefing","Estrategia y propuesta","Presupuesto y contrato","Calendarios","Guiones","Campañas","Marca","Material del cliente","Otros"];
const REGLAS=[["Briefing",/briefing|preguntas|reunion/],["Presupuesto y contrato",/presupuesto|factura|contrato|acuerdo/],["Calendarios",/calendario|plan de grabacion/],["Guiones",/guion|script|hook|story|stories|reel/],["Campañas",/reto|sorteo|campana|promo|fit dates/],["Estrategia y propuesta",/estrategia|propuesta|presentacion/],["Marca",/colores|tipografia|logo|marca|brand/],["Material del cliente",/material|dossier|informacion|contexto/],["Otros",/./]];
const sinTildes=t=>t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const orden=n=>APARTADOS.indexOf(REGLAS.find(r=>r[1].test(sinTildes(n)))[0]);
const sinNumero=t=>String(t||"").replace(/^\s*[RCS]\d+\s*[·:.\-]\s*/i,"");
const de=s=>D.archivos.filter(a=>a.seccion==s);
const pieza=p=>({n:p.titulo,img:D.url[p.portada],s:corta(p.fecha)+" · "+(p.publicada?"Publicado":"En preparación"),c:p.copy});
const archivo=a=>{const u=D.url[a.ruta],foto=/\.jpe?g$|\.png$|\.webp$/i.test(a.ruta),video=a.x.v;
  return{n:a.nombre,img:D.url[a.ruta+".jpg"]||(foto?u:""),s:video?"Vídeo":"",url:video?"":u}};
const card=x=>`<button class="card" data-o="${abre(x)}">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:`<span class="sin">${x.video?"▶ Vídeo":"Archivo"}</span>`}${x.video&&x.img?'<i class="play">▶</i>':""}<b>${esc(x.n)}</b><small>${esc(x.s)}</small></button>`;
const ICONO='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>';
const carpeta=(texto,n,ir)=>`<button class="carpeta" data-r="${esc(JSON.stringify(ir))}">${ICONO}<span><b>${esc(texto)}</b><small>${n?n+(n==1?" archivo":" archivos"):"vacía"}</small></span></button>`;
const migas=pasos=>`<div class="migas">${pasos.map(([t,ir],i)=>i<pasos.length-1?`<button data-r="${esc(JSON.stringify(ir))}">${esc(t)}</button> › `:`<b>${esc(t)}</b>`).join("")}</div>`;
const nomMes=m=>m=="general"?"General":cap(MES[+m.slice(5)-1])+" "+m.slice(0,4);
const fila=a=>`<button class="fila" data-o="${abre(archivo(a))}"><span>${esc(a.nombre)}</span><small>${a.x.f?corta(a.x.f)+" "+a.x.f.slice(0,4):""}</small><i>PDF</i></button>`;
const porMes=(l,mesDe,pintar)=>{const g={};l.forEach(a=>(g[mesDe(a)||""]??=[]).push(a));
  return Object.keys(g).sort().reverse().map(m=>(m?`<h2>${nomMes(m)}</h2>`:"")+g[m].map(pintar).join("")).join("")};
/* Todo lo de la sección Archivos: piezas del calendario y archivos sueltos, con su mes y su tipo */
const cosas=()=>D.piezas.filter(p=>p.portada!==null).map(p=>({m:p.fecha.slice(0,7),t:TIPO[p.tipo]||"Otros",o:p.fecha,x:{...pieza(p),n:sinNumero(p.titulo)||"Sin título",s:corta(p.fecha),video:false}}))
  .concat(de("archivos").map(a=>({m:a.x.m||"general",t:a.x.t||"Otros",o:a.x.o||"",x:{...archivo(a),video:a.x.v}})));
const V={
cal(){
  const [a,m]=mes.split("-").map(Number),ini=(new Date(a,m-1,1).getDay()+6)%7,n=new Date(a,m,0).getDate();
  let h=cab("Calendario",`<div class="mes"><button data-m="-1" aria-label="Mes anterior">‹</button><b>${nom(mes)}</b><button data-m="1" aria-label="Mes siguiente">›</button><button data-hoy>Hoy</button></div><div class="leyenda">${D.pilares.map((p,j)=>`<span><i style="background:${COL[j%4]}"></i>${esc(p)}</span>`).join("")}</div>`)
    +'<div class="cont"><div class="cal">'+["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(d=>`<div class="dn">${d}</div>`).join("")+'<div class="celda fuera"></div>'.repeat(ini);
  for(let d=1;d<=n;d++){
    const f=mes+"-"+String(d).padStart(2,"0"),finde=(ini+d-1)%7>4;
    h+=`<div class="celda ${finde?"finde":""} ${f==hoy?"hoy":""}"><span>${d}</span>`+D.piezas.filter(p=>p.fecha==f).map(p=>{
      const i=D.pilares.indexOf(p.pilar),c=i<0?"#c6c8cc":COL[i%4],img=D.url[p.portada];
      return `<button class="ev ${img?"":"solo"}" data-o="${abre(pieza(p))}" aria-label="${esc(p.titulo)}" style="background:${c};color:${i<0||i%4>1?"#111":"#fff"}">${img?`<img src="${esc(img)}" alt="" loading="lazy">`:""}<div><span>${esc(p.titulo)}</span><small>${p.publicada?"✓ ":""}${esc(p.tipo)} · ${p.publicada?"Publicado":"En preparación"}</small></div></button>`}).join("")+"</div>";
  }
  return h+"</div></div>";
},
arch(){
  const l=cosas(),num=m=>+m.slice(0,4)*12+ +m.slice(5)-1,con=l.filter(x=>x.m!="general").map(x=>num(x.m)),ya=num(hoy.slice(0,7)),lleno=new Set(con),meses=[];
  for(let n=Math.min(ya,...con);n<=Math.max(ya+2,...con);n++)meses.push(Math.floor(n/12)+"-"+String(n%12+1).padStart(2,"0"));
  meses.sort((a,b)=>(lleno.has(num(b))-lleno.has(num(a)))||(lleno.has(num(a))?b.localeCompare(a):a.localeCompare(b)));
  if(l.some(x=>x.m=="general"))meses.push("general");
  const [m,t]=ruta,suyas=(m,t)=>l.filter(x=>x.m==m&&(!t||x.t==t)).sort((a,b)=>a.o.localeCompare(b.o));
  const rot=t=>m=="general"?t:t+" "+MES[+m.slice(5)-1];
  if(!m)return cab("Archivos")+`<div class="cont"><div class="carpetas">${meses.map(m=>carpeta(nomMes(m),suyas(m).length,[m])).join("")}</div></div>`;
  const pasos=[["Archivos",[]],[nomMes(m),[m]]];
  if(!t){const tipos=m=="general"?[...new Set(suyas(m).map(x=>x.t))]:TIPOS.filter(t=>FIJOS.includes(t)||suyas(m,t).length);
    return cab("Archivos")+`<div class="cont">${migas(pasos)}<div class="carpetas">${tipos.map(t=>carpeta(rot(t),suyas(m,t).length,[m,t])).join("")}</div></div>`}
  return cab("Archivos")+`<div class="cont">${migas([...pasos,[rot(t),[m,t]]])}<div class="rejilla">${suyas(m,t).map(x=>card(x.x)).join("")||'<p class="vacio">Todavía no hay nada.</p>'}</div></div>`;
},
fact(){
  const l=de("facturas").sort((a,b)=>b.nombre.localeCompare(a.nombre));
  return cab("Facturas")+'<div class="cont estrecho">'+(l.length?porMes(l,a=>a.x.m,a=>`<button class="fila" data-o="${abre(archivo(a))}"><span>${esc(a.nombre)}</span><i class="${a.x.e=="Pagada"?"ok":""}">${a.x.e=="Pagada"?"✓ ":""}${esc(a.x.e||"")}</i></button>`):'<p class="vacio">Todavía no hay facturas.</p>')+"</div>";
},
docs(){
  const l=de("documentos"),mios=l.filter(a=>a.del_cliente),otros=l.filter(a=>!a.del_cliente),camino=ruta;
  const dentro=a=>camino.every((c,i)=>(a.x.c||[])[i]==c);
  const aqui=otros.filter(a=>dentro(a)&&(a.x.c||[]).length==camino.length);
  const subs=[...new Set(otros.filter(a=>dentro(a)&&(a.x.c||[]).length>camino.length).map(a=>a.x.c[camino.length]))].sort((a,b)=>orden(a)-orden(b)||a.localeCompare(b,"es"));
  const cuantos=s=>otros.filter(a=>dentro(a)&&(a.x.c||[])[camino.length]==s).length;
  return cab("Documentos",'<label class="btn" style="margin-left:auto">+ Añadir archivo<input type="file" id="sube" hidden></label>')
    +'<div class="cont estrecho"><p id="estado" role="status"></p>'+(camino.length?migas([["Documentos",[]],...camino.map((c,i)=>[c,camino.slice(0,i+1)])]):"")
    +subs.map(s=>`<button class="carpeta linea" data-r="${esc(JSON.stringify([...camino,s]))}">${ICONO}<span><b>${esc(s)}</b></span><small>${cuantos(s)}</small></button>`).join("")
    +porMes(aqui,a=>(a.x.f||"").slice(0,7),fila)
    +(!camino.length&&mios.length?"<h2>Añadidos por ti</h2>"+mios.map(fila).join(""):"")+"</div>";
},
notas:()=>cab("Notas")+`<div class="cont estrecho"><textarea id="txt" maxlength="5000" placeholder="Escribe una nota, una idea o algo que quieras pedir…" aria-label="Nueva nota"></textarea><button class="btn" id="add" style="margin-top:8px">Guardar nota</button>${D.notas.map(n=>`<div class="nota"><p>${esc(n.texto)}</p><footer><span>${corta(n.creada)} · ${esc(n.autor)}</span><button data-b="${+n.id}">Borrar</button></footer></div>`).join("")}</div>`
};
function pinta(){
  hoja=[];$("dialog").close();
  $("nav").innerHTML=NAV.map(([k,n])=>`<button class="${k==vista?"on":""}" data-v="${k}">${n}</button>`).join("");
  $("#cliente").innerHTML=empresas.length>1?`<select aria-label="Empresa">${empresas.map(e=>`<option value="${+e.id}" ${e.id==E.id?"selected":""}>${esc(e.nombre)}</option>`).join("")}</select>`:`<b>${esc(E.nombre)}</b>`;
  $("main").innerHTML=V[vista]();
}
const falla=e=>alert(e.message);

/* ---- eventos ---- */
$("#f").onsubmit=async e=>{
  e.preventDefault();const boton=$("#f button");boton.disabled=true;
  const r=await fetch(URL_SB+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:CLAVE,"Content-Type":"application/json"},body:JSON.stringify({email:$("#correo").value.trim().toLowerCase(),password:$("#clave").value})}).catch(()=>null);
  boton.disabled=false;
  // Mismo mensaje exista o no el correo: no se revela quién es cliente.
  if(!r||!r.ok){$("#aviso").textContent=!r?"No hay conexión. Inténtalo de nuevo.":r.status==429?"Demasiados intentos. Espera unos minutos.":"Correo o contraseña incorrectos.";return}
  const j=await r.json();guarda({t:j.access_token,r:j.refresh_token,h:Date.now()+j.expires_in*1000,c:!!j.user?.user_metadata?.cambiar});
  $("#clave").value="";$("#aviso").textContent="";entra();
};
$("#fn").onsubmit=async e=>{
  e.preventDefault();const n=$("#nueva").value;
  if(n!=$("#repite").value){$("#aviso").textContent="Las dos contraseñas no coinciden.";return}
  try{await pide("/auth/v1/user",{password:n,data:{cambiar:false}},"PUT")}
  catch(x){$("#aviso").textContent="No se ha podido guardar. Prueba con otra contraseña distinta.";return}
  guarda({...sesion,c:false});$("#fn").reset();entra();
};
$("#cambiar").onclick=pideNueva;
$("#salir").onclick=()=>{if(sesion)fetch(URL_SB+"/auth/v1/logout",{method:"POST",headers:{apikey:CLAVE,Authorization:"Bearer "+sesion.t}}).catch(()=>{});D=null;$("main").innerHTML="";salir()};
document.addEventListener("change",async e=>{
  if(e.target.tagName=="SELECT"){ruta=[];E=empresas.find(x=>x.id==e.target.value);await carga().then(pinta).catch(falla);return}
  if(e.target.id!="sube"||!e.target.files[0])return;
  const f=e.target.files[0];
  if(f.size>20*1048576)return alert("El archivo pesa más de 20 MB.");
  $("#estado").textContent="Subiendo…";
  const ruta=E.id+"/subidas/"+Date.now()+"-"+f.name.normalize("NFD").replace(/[^\w.-]+/g,"-").slice(-80);
  try{
    await api("/storage/v1/object/portal/"+ruta,{method:"POST",headers:{"Content-Type":f.type||"application/octet-stream"},body:f});
    await pide("/rest/v1/archivos",{empresa_id:E.id,seccion:"documentos",nombre:f.name,detalle:"Añadido "+corta(hoy),ruta,del_cliente:true});
    await carga();pinta();
  }catch(x){$("#estado").textContent="";falla(x)}
});
document.addEventListener("click",async e=>{
  try{
    if(e.target.id=="add"){const t=$("#txt").value.trim();if(!t)return;e.target.disabled=true;await pide("/rest/v1/notas",{empresa_id:E.id,texto:t});await carga();return pinta()}
    const b=e.target.closest("[data-v],[data-m],[data-o],[data-b],[data-r],[data-hoy]");if(!b)return;
    if(b.dataset.v){vista=b.dataset.v;ruta=[];scrollTo(0,0);return pinta()}
    if(b.dataset.m){const [a,m]=mes.split("-").map(Number);mes=new Date(a,m-1+ +b.dataset.m,15).toLocaleDateString("sv-SE").slice(0,7);return pinta()}
    if(b.dataset.r){ruta=JSON.parse(b.dataset.r);scrollTo(0,0);return pinta()}
    if(b.dataset.hoy!==undefined){mes=hoy.slice(0,7);return pinta()}
    if(b.dataset.b){if(!confirm("¿Borrar esta nota?"))return;await api("/rest/v1/notas?id=eq."+ +b.dataset.b,{method:"DELETE"});await carga();return pinta()}
    const x=hoja[b.dataset.o],d=$("dialog");
    d.innerHTML=`<h2 style="margin:0">${esc(x.n)}</h2>${x.img?`<img src="${esc(x.img)}" alt="">`:""}<p>${esc(x.s)}</p>${x.c?`<p>${esc(x.c)}</p>`:""}${x.url?`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Abrir archivo</a></p>`:""}<button class="btn ancho" onclick="this.closest('dialog').close()">Volver</button>`;
    d.showModal();
  }catch(x){falla(x)}
});

/* ---- al día con el panel: se vuelve a cargar solo ---- */
async function refresca(){
  if(!sesion||!D||document.hidden||$("#app").hidden||$("dialog").open||vista=="notas")return;
  const huella=()=>JSON.stringify([D.piezas,D.archivos.map(a=>[a.ruta,a.nombre,a.detalle]),D.notas]);
  const antes=huella();
  try{await carga()}catch(e){return}
  if(huella()!=antes&&!$("dialog").open){const y=scrollY;pinta();scrollTo(0,y)}
}
setInterval(refresca,30000);
document.addEventListener("visibilitychange",refresca);

/* ---- arranque: con la sesión guardada ---- */
async function entra(){
  if(sesion.c)return pideNueva();
  try{
    empresas=await api("/rest/v1/empresas?order=nombre");
    if(!empresas.length){salir();$("#aviso").textContent="Tu correo todavía no tiene acceso.";return}
    E=empresas[0];vista="cal";await carga();$("#login").hidden=true;$("#app").hidden=false;pinta();
  }catch(x){salir();$("#aviso").textContent=x.message}
}
(()=>{
  try{sesion=JSON.parse(localStorage.getItem("az-sesion"))}catch(e){}
  if(location.hash)history.replaceState(null,"",location.pathname);
  if(!sesion){$("#login").hidden=false;return}
  entra();
})();
