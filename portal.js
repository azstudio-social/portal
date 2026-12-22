/* Portal de clientes. La clave de abajo es la pública: quién ve qué lo deciden las reglas de la base. */
const URL_SB="https://sokiccrqudnrdapeavwo.supabase.co", CLAVE="sb_publishable_nXI6d5dpiYFTB44EulXAfg__GUHbQek";
const MES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"],COL=["#5E4B37","#8B7355","#DCCFC0","#EDE5DB"];
const NAV=[["cal","Calendario"],["arch","Archivos"],["fact","Facturas"],["docs","Documentos"],["notas","Notas"]];
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const hoy=new Date().toLocaleDateString("sv-SE"),corta=f=>+f.slice(8,10)+" "+MES[+f.slice(5,7)-1].slice(0,3),nom=m=>MES[+m.slice(5)-1]+" "+m.slice(0,4);
let sesion=null,empresas=[],E=null,D=null,vista="cal",mes=hoy.slice(0,7),hoja=[];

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
function salir(){guarda(null);$("#app").hidden=true;$("#login").hidden=false}

/* ---- datos ---- */
async function carga(){
  const f="?empresa_id=eq."+E.id;
  const [piezas,archivos,notas]=await Promise.all([api("/rest/v1/piezas"+f+"&order=fecha"),api("/rest/v1/archivos"+f+"&order=id"),api("/rest/v1/notas"+f+"&order=creada.desc")]);
  const rutas=[...piezas.map(p=>p.portada),...archivos.flatMap(a=>[a.ruta,a.seccion=="archivos"?null:a.ruta+".jpg"])].filter(Boolean);
  const url={};
  if(rutas.length)(await pide2("/storage/v1/object/sign/portal",{expiresIn:3600,paths:rutas})).forEach(x=>{if(x.signedURL)url[x.path]=URL_SB+"/storage/v1"+x.signedURL});
  const cuenta={};piezas.forEach(p=>{if(p.pilar)cuenta[p.pilar]=(cuenta[p.pilar]||0)+1});
  D={piezas,archivos,notas,url,pilares:Object.keys(cuenta).sort((a,b)=>cuenta[b]-cuenta[a])};
}
const pide2=(ruta,cuerpo)=>api(ruta,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(cuerpo)});

/* ---- vistas ---- */
const abre=x=>hoja.push(x)-1;
const cab=(rot,t,extra="")=>`<div class="cab"><div><div class="rot">${rot}</div><h1>${esc(t)}</h1></div>${extra}</div>`;
const pieza=p=>({n:p.titulo,img:D.url[p.portada],s:corta(p.fecha)+" · "+(p.publicada?"Publicado":"En preparación"),c:p.copy});
const archivo=a=>{const u=D.url[a.ruta],foto=/\.jpe?g$|\.png$|\.webp$/i.test(a.ruta);return{n:a.nombre,img:D.url[a.ruta+".jpg"]||(foto?u:""),s:a.detalle||"",url:u}};
const card=x=>`<button class="card" data-o="${abre(x)}">${x.img?`<img src="${esc(x.img)}" alt="">`:'<span class="sin">Archivo</span>'}<b>${esc(x.n)}</b><small>${esc(x.s)}</small></button>`;
const grupo=(t,l)=>l.length?`<h2>${esc(t)}</h2><div class="rejilla">${l.map(card).join("")}</div>`:"";
const de=s=>D.archivos.filter(a=>a.seccion==s);
const V={
cal(){
  const [a,m]=mes.split("-").map(Number),ini=(new Date(a,m-1,1).getDay()+6)%7,n=new Date(a,m,0).getDate();
  let h=cab("Calendario",E.nombre,`<div class="mes"><button data-m="-1" aria-label="Mes anterior">‹</button><b>${nom(mes)}</b><button data-m="1" aria-label="Mes siguiente">›</button></div><div class="leyenda">${D.pilares.map((p,j)=>`<span><i style="background:${COL[j%4]}"></i>${esc(p)}</span>`).join("")}</div>`)
    +'<div class="cont"><div class="cal">'+["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"].map(d=>`<div class="dn">${d}</div>`).join("")+'<div class="celda fuera"></div>'.repeat(ini);
  for(let d=1;d<=n;d++){
    const f=mes+"-"+String(d).padStart(2,"0");
    h+=`<div class="celda ${f==hoy?"hoy":""}"><span>${d}</span>`+D.piezas.filter(p=>p.fecha==f).map(p=>{
      const i=D.pilares.indexOf(p.pilar),c=i<0?"#3a332b":COL[i%4],img=D.url[p.portada];
      return `<button class="ev ${img?"":"solo"}" data-o="${abre(pieza(p))}" aria-label="${esc(p.titulo)}" style="background:${c};color:${i%4>1?"#141210":"#F7F5F2"}">${img?`<img src="${esc(img)}" alt="">`:""}<div><span>${esc(p.titulo)}</span><small>${p.publicada?"✓ Publicado":"En preparación"}</small></div></button>`}).join("")+"</div>";
  }
  return h+"</div></div>";
},
arch(){
  const de_tipo=t=>D.piezas.filter(p=>p.tipo==t&&p.portada).reverse().map(pieza);
  return cab("Archivos","Archivos")+'<div class="cont">'+grupo("Reels",de_tipo("reel"))+grupo("Carruseles",de_tipo("carrusel"))+grupo("Stories",de("archivos").map(archivo))+"</div>";
},
fact:()=>cab("Cobros","Facturas")+'<div class="cont">'+(de("facturas").length?`<div class="rejilla">${de("facturas").map(a=>card(archivo(a))).join("")}</div>`:'<p class="vacio">Todavía no hay facturas.</p>')+"</div>",
docs(){
  const l=de("documentos"),mios=l.filter(a=>a.del_cliente),otros=l.filter(a=>!a.del_cliente),g={};
  otros.forEach(a=>(g[a.detalle||"Documentos"]??=[]).push(archivo(a)));
  return cab("Documentos","Documentos",'<label class="btn" style="margin-left:auto">+ Añadir archivo<input type="file" id="sube" hidden></label>')
    +'<div class="cont"><p id="estado" role="status"></p>'+grupo("Añadidos por ti",mios.map(archivo))+Object.entries(g).map(([k,v])=>grupo(k,v)).join("")+"</div>";
},
notas:()=>cab("Notas","Notas")+`<div class="cont" style="max-width:720px"><textarea id="txt" maxlength="5000" placeholder="Escribe una nota, una idea o algo que quieras pedir…" aria-label="Nueva nota"></textarea><button class="btn" id="add" style="margin-top:8px">Guardar nota</button>${D.notas.map(n=>`<div class="nota"><p>${esc(n.texto)}</p><footer><span>${corta(n.creada)} · ${esc(n.autor)}</span><button data-b="${+n.id}">Borrar</button></footer></div>`).join("")}</div>`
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
  const r=await fetch(URL_SB+"/auth/v1/otp?redirect_to="+encodeURIComponent(location.origin+location.pathname),{method:"POST",headers:{apikey:CLAVE,"Content-Type":"application/json"},body:JSON.stringify({email:$("#correo").value.trim().toLowerCase(),create_user:false})}).catch(()=>null);
  boton.disabled=false;
  // Mismo mensaje haya o no acceso: no se revela qué correos son clientes.
  $("#aviso").textContent=!r?"No hay conexión. Inténtalo de nuevo.":r.status==429?"Demasiados intentos. Espera unos minutos.":"Si tu correo tiene acceso, te llegará un código en un momento.";
  if(r&&r.status!=429){$("#fc").hidden=false;$("#codigo").focus()}
};
$("#fc").onsubmit=async e=>{
  e.preventDefault();
  const r=await fetch(URL_SB+"/auth/v1/verify",{method:"POST",headers:{apikey:CLAVE,"Content-Type":"application/json"},body:JSON.stringify({type:"email",email:$("#correo").value.trim().toLowerCase(),token:$("#codigo").value.trim()})}).catch(()=>null);
  if(!r||!r.ok){$("#aviso").textContent=r?"Ese código no vale. Revísalo o pide otro.":"No hay conexión. Inténtalo de nuevo.";return}
  const j=await r.json();guarda({t:j.access_token,r:j.refresh_token,h:Date.now()+j.expires_in*1000});location.reload();
};
$("#salir").onclick=()=>{if(sesion)fetch(URL_SB+"/auth/v1/logout",{method:"POST",headers:{apikey:CLAVE,Authorization:"Bearer "+sesion.t}}).catch(()=>{});D=null;$("main").innerHTML="";salir()};
document.addEventListener("change",async e=>{
  if(e.target.tagName=="SELECT"){E=empresas.find(x=>x.id==e.target.value);await carga().then(pinta).catch(falla);return}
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
    const b=e.target.closest("[data-v],[data-m],[data-o],[data-b]");if(!b)return;
    if(b.dataset.v){vista=b.dataset.v;scrollTo(0,0);return pinta()}
    if(b.dataset.m){const [a,m]=mes.split("-").map(Number);mes=new Date(a,m-1+ +b.dataset.m,15).toLocaleDateString("sv-SE").slice(0,7);return pinta()}
    if(b.dataset.b){if(!confirm("¿Borrar esta nota?"))return;await api("/rest/v1/notas?id=eq."+ +b.dataset.b,{method:"DELETE"});await carga();return pinta()}
    const x=hoja[b.dataset.o],d=$("dialog");
    d.innerHTML=`<h2 style="margin:0">${esc(x.n)}</h2>${x.img?`<img src="${esc(x.img)}" alt="">`:""}<p>${esc(x.s)}</p>${x.c?`<p>${esc(x.c)}</p>`:""}${x.url?`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Abrir archivo</a></p>`:""}<button class="btn ancho" onclick="this.closest('dialog').close()">Volver</button>`;
    d.showModal();
  }catch(x){falla(x)}
});

/* ---- arranque: con el enlace del correo, o con la sesión guardada ---- */
(async()=>{
  const h=new URLSearchParams(location.hash.slice(1));
  if(h.get("access_token"))guarda({t:h.get("access_token"),r:h.get("refresh_token"),h:Date.now()+ +h.get("expires_in")*1000});
  else try{sesion=JSON.parse(localStorage.getItem("az-sesion"))}catch(e){}
  if(location.hash)history.replaceState(null,"",location.pathname);
  if(!sesion){$("#login").hidden=false;if(h.get("error"))$("#aviso").textContent="Ese enlace ya no vale. Pide uno nuevo.";return}
  try{
    empresas=await api("/rest/v1/empresas?order=nombre");
    if(!empresas.length){salir();$("#aviso").textContent="Tu correo todavía no tiene acceso.";return}
    E=empresas[0];await carga();$("#app").hidden=false;pinta();
  }catch(x){salir();$("#aviso").textContent=x.message}
})();
