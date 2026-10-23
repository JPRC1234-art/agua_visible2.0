/* AguaVisible: prototipo sin servidor. Todo se guarda en localStorage. */

// ===== Configuración =====
const INSTITUTO = "Instituto Tecnológico de Ciudad Constitución";
const OTRO_LUGAR = "Otro lugar";
const PANTALLAS = ["reportar", "reportes", "consejos", "cuenta"];
const LADO_MAX_FOTO = 640;
const SEMANA_MS = 7 * 24 * 3600 * 1000;

const LUGARES = [
  "Edificio A", "Edificio B", "Edificio C", "Edificio D",
  "Biblioteca", "Laboratorios de cómputo", "Talleres / laboratorios pesados",
  "Cafetería", "Baños (edificio académico)", "Baños (área deportiva)",
  "Canchas y áreas deportivas", "Jardines y áreas verdes",
  "Estacionamiento", "Auditorio", OTRO_LUGAR
];

// Litros por hora aproximados, solo para estimar en el prototipo
const TIPOS = {
  fuga_via: { nombre: "Fuga en pasillos o patios", lh: 300 },
  fuga_peq: { nombre: "Fuga pequeña o goteo", lh: 5 },
  bano:     { nombre: "Llave de baño o bebedero abierta", lh: 150 },
  manguera: { nombre: "Manguera abierta", lh: 500 },
  riego:    { nombre: "Riego excesivo de jardines", lh: 200 },
  otro:     { nombre: "Otro", lh: 50 }
};

const DURACIONES = [
  { nombre: "1 hora", horas: 1 },
  { nombre: "6 horas", horas: 6 },
  { nombre: "1 día", horas: 24 },
  { nombre: "3 días", horas: 72 }
];

const CONSEJOS = [
  "Repara las fugas y los goteos en cuanto los notes: una llave que gotea pierde agua todos los días.",
  "Riega tus plantas temprano por la mañana o al atardecer, para que se evapore menos agua.",
  "Cierra la llave mientras te enjabonas o te lavas los dientes.",
  "Usa cubeta y jerga para lavar el auto, en lugar de manguera abierta.",
  "Barre las banquetas y patios en vez de lavarlos con manguera.",
  "Reutiliza el agua del enjuague para regar plantas o limpiar pisos."
];

// ===== Utilidades =====
const $ = id => document.getElementById(id);
const formatear = n => Math.round(n).toLocaleString("es-MX");

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto;
  return div.innerHTML;
}

function avisar(texto) {
  const caja = $("aviso");
  caja.textContent = texto;
  caja.hidden = false;
  setTimeout(() => caja.hidden = true, 2600);
}

function leerAlmacen(clave, valorInicial) {
  try { return JSON.parse(localStorage.getItem(clave)) ?? valorInicial; }
  catch { return valorInicial; }
}

function guardarAlmacen(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; }
  catch { return false; }
}

// ===== Estado =====
let reportes = leerAlmacen("av_reportes", []);
let usuarios = leerAlmacen("av_usuarios", []);
let sesion = leerAlmacen("av_sesion", null);   // { numControl, usuario }
let fotoActual = null;                         // imagen comprimida en base64
let ubicacion = null;                          // { lat, lng }

function guardarReportes() {
  const ok = guardarAlmacen("av_reportes", reportes);
  if (!ok) avisar("No hay espacio en el teléfono. Borra reportes antiguos.");
  return ok;
}

// ===== Cuenta =====
// La contraseña queda en texto plano porque no hay servidor. En una app real
// se enviaría cifrada y se guardaría con hash.
function registrar(evento) {
  evento.preventDefault();
  const numControl = $("rNumControl").value.trim();
  const usuario = $("rUsuario").value.trim().toLowerCase();
  const pass = $("rPass").value;

  const error =
    !numControl ? "Escribe tu número de control." :
    !usuario ? "Escribe un nombre de usuario." :
    pass.length < 4 ? "La contraseña debe tener al menos 4 caracteres." :
    usuarios.some(u => u.numControl === numControl) ? "Ese número de control ya está registrado." :
    usuarios.some(u => u.usuario === usuario) ? "Ese nombre de usuario ya está en uso." : "";

  $("rError").textContent = error;
  if (error) return;

  const nuevo = { numControl, usuario, pass };
  usuarios.push(nuevo);
  guardarAlmacen("av_usuarios", usuarios);
  abrirSesion(nuevo);
  avisar(`Cuenta creada. ¡Bienvenido, ${usuario}!`);
}

function entrar(evento) {
  evento.preventDefault();
  const dato = $("lNumControl").value.trim().toLowerCase();
  const pass = $("lPass").value;

  const encontrado = usuarios.find(u =>
    (u.numControl.toLowerCase() === dato || u.usuario === dato) && u.pass === pass);

  $("lError").textContent = encontrado ? "" : "Número de control, usuario o contraseña incorrectos.";
  if (encontrado) abrirSesion(encontrado);
}

function abrirSesion(usuario) {
  sesion = { numControl: usuario.numControl, usuario: usuario.usuario };
  guardarAlmacen("av_sesion", sesion);
  mostrarApp();
}

function cerrarSesion() {
  if (!confirm("¿Cerrar sesión?")) return;
  sesion = null;
  localStorage.removeItem("av_sesion");
  $("formRegistro").reset();
  $("formLogin").reset();
  $("p-auth").hidden = false;
  $("app").hidden = true;
  $("nav").hidden = true;
}

function cambiarFormularioAcceso(mostrarRegistro) {
  $("formRegistro").hidden = !mostrarRegistro;
  $("formLogin").hidden = mostrarRegistro;
}

function mostrarApp() {
  $("p-auth").hidden = true;
  $("app").hidden = false;
  $("nav").hidden = false;
  $("cUsuario").textContent = sesion.usuario;
  $("cNumControl").textContent = sesion.numControl;
  $("iniciales").textContent = sesion.usuario.slice(0, 2).toUpperCase();
  pintarTodo();
  irA("reportar");
}

// ===== Formulario de reporte =====
function llenarOpciones() {
  $("lugar").innerHTML = LUGARES.map(l => `<option value="${l}">${l}</option>`).join("");
  $("tipo").innerHTML = Object.entries(TIPOS)
    .map(([clave, t]) => `<option value="${clave}">${t.nombre}</option>`).join("");
  $("duracion").innerHTML = DURACIONES
    .map(d => `<option value="${d.horas}">${d.nombre}</option>`).join("");
}

function lugarElegido() {
  const lugar = $("lugar").value;
  if (lugar !== OTRO_LUGAR) return lugar;
  return $("lugarOtro").value.trim() || "Otro lugar (sin especificar)";
}

function litrosEstimados() {
  return TIPOS[$("tipo").value].lh * Number($("duracion").value);
}

function mostrarEstimado() {
  $("estimado").textContent = formatear(litrosEstimados());
}

function alternarCampoOtro() {
  const esOtro = $("lugar").value === OTRO_LUGAR;
  $("lugarOtroLbl").hidden = !esOtro;
  $("lugarOtro").hidden = !esOtro;
  if (!esOtro) $("lugarOtro").value = "";
}

// Reduce la foto para que quepa en localStorage
function cargarFoto(evento) {
  const archivo = evento.target.files[0];
  if (!archivo) return;

  const lector = new FileReader();
  lector.onload = () => {
    const imagen = new Image();
    imagen.onload = () => {
      const escala = Math.min(1, LADO_MAX_FOTO / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = imagen.width * escala;
      lienzo.height = imagen.height * escala;
      lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      fotoActual = lienzo.toDataURL("image/jpeg", 0.6);
      $("previa").src = fotoActual;
      $("previa").style.display = "block";
    };
    imagen.src = lector.result;
  };
  lector.readAsDataURL(archivo);
}

function pedirUbicacion() {
  if (!navigator.geolocation) {
    $("ubiEstado").textContent = "Este navegador no permite ubicación.";
    return;
  }
  $("ubiEstado").textContent = "Buscando ubicación…";
  navigator.geolocation.getCurrentPosition(
    pos => {
      ubicacion = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      $("ubiEstado").textContent = "Ubicación guardada.";
    },
    () => $("ubiEstado").textContent = "No se pudo obtener la ubicación. Revisa el permiso del navegador.",
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function limpiarFormulario() {
  fotoActual = null;
  ubicacion = null;
  $("foto").value = "";
  $("previa").style.display = "none";
  $("comentario").value = "";
  $("lugar").selectedIndex = 0;
  alternarCampoOtro();
  $("ubiEstado").textContent = "Sin ubicación. Puedes enviar el reporte de todos modos.";
}

function enviarReporte() {
  if (!fotoActual) { avisar("Primero toma una foto del desperdicio."); return; }

  reportes.unshift({
    id: Date.now(),
    foto: fotoActual,
    lugar: lugarElegido(),
    tipo: $("tipo").value,
    horas: Number($("duracion").value),
    litros: litrosEstimados(),
    nota: $("comentario").value.trim(),
    ubicacion,
    fecha: new Date().toISOString(),
    resuelto: false,
    usuario: sesion.usuario,
    numControl: sesion.numControl
  });

  if (!guardarReportes()) { reportes.shift(); return; }

  limpiarFormulario();
  avisar("Reporte enviado. ¡Gracias por cuidar el agua!");
  pintarTodo();
  irA("reportes");
}

// ===== Pintar pantallas =====
function pintarContador() {
  const resueltos = reportes.filter(r => r.resuelto);
  const total = reportes.reduce((suma, r) => suma + r.litros, 0);
  const recuperados = resueltos.reduce((suma, r) => suma + r.litros, 0);
  const porcentajeActivo = total ? Math.max(6, (total - recuperados) / total * 100) : 0;

  $("litros").textContent = formatear(total);
  $("nRep").textContent = reportes.length;
  $("nRes").textContent = resueltos.length;
  $("litrosRes").textContent = formatear(recuperados);
  $("nivel").style.width = porcentajeActivo + "%";
}

function htmlReporte(r) {
  const enlaceMapa = r.ubicacion
    ? `<a href="https://www.google.com/maps?q=${r.ubicacion.lat},${r.ubicacion.lng}" target="_blank" rel="noopener">Ver en el mapa</a>`
    : "Sin ubicación";

  return `<img alt="Foto del desperdicio" src="${r.foto}">
    <h3>${TIPOS[r.tipo].nombre}</h3>
    <span class="etiqueta ${r.resuelto ? "ok" : ""}">${r.resuelto ? "Resuelto" : "Activo"}</span>
    <p class="nota">📍 ${escapar(r.lugar || "Lugar no especificado")}</p>
    <p class="nota">Reportado por <b>${escapar(r.usuario || "anónimo")}</b> · ${new Date(r.fecha).toLocaleString("es-MX")} · ${formatear(r.litros)} litros estimados</p>
    ${r.nota ? `<p>${escapar(r.nota)}</p>` : ""}
    <p class="nota">${enlaceMapa}</p>
    <div class="fila">
      <button class="sec" data-accion="resolver" data-id="${r.id}">${r.resuelto ? "Marcar como activo" : "Marcar como resuelto"}</button>
      <button class="peligro" data-accion="eliminar" data-id="${r.id}">Eliminar</button>
    </div>`;
}

function pintarLista() {
  const lista = $("lista");
  lista.innerHTML = reportes.length
    ? ""
    : '<div class="tarjeta">Aún no hay reportes. Toma la primera foto en la pestaña Reportar.</div>';

  for (const r of reportes) {
    const tarjeta = document.createElement("div");
    tarjeta.className = "tarjeta rep";
    tarjeta.innerHTML = htmlReporte(r);
    lista.appendChild(tarjeta);
  }
}

function pintarReto() {
  const recientes = reportes.filter(r => Date.now() - new Date(r.fecha) < SEMANA_MS).length;
  $("reto").value = Math.min(3, recientes);
  $("retoTxt").textContent = recientes >= 3
    ? "¡Reto cumplido!"
    : `Llevas ${recientes} de 3 reportes esta semana.`;
}

function pintarInsignias() {
  const resueltos = reportes.filter(r => r.resuelto).length;
  const insignias = [
    { nombre: "Primer aviso", lograda: reportes.length >= 1 },
    { nombre: "Comunidad vigilante", lograda: reportes.length >= 5 },
    { nombre: "Guardián del agua", lograda: reportes.length >= 10 },
    { nombre: "Agua salvada", lograda: resueltos >= 1 }
  ];
  $("insignias").innerHTML = insignias
    .map(i => `<span class="insignia ${i.lograda ? "on" : ""}">${i.nombre}</span>`).join("");
}

function pintarTodo() {
  pintarContador();
  pintarLista();
  pintarReto();
  pintarInsignias();
  $("consejos").innerHTML = CONSEJOS.map(c => `<li>${c}</li>`).join("");
}

// ===== Acciones sobre los reportes =====
function accionEnLista(evento) {
  const boton = evento.target.closest("button");
  if (!boton) return;

  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === "resolver") {
    const reporte = reportes.find(r => r.id === id);
    reporte.resuelto = !reporte.resuelto;
  } else if (boton.dataset.accion === "eliminar") {
    reportes = reportes.filter(r => r.id !== id);
  }
  guardarReportes();
  pintarTodo();
}

function borrarTodo() {
  if (!confirm("¿Borrar todos los reportes guardados en este teléfono?")) return;
  reportes = [];
  guardarReportes();
  pintarTodo();
}

// ===== Navegación =====
function irA(nombre) {
  for (const p of PANTALLAS) $("p-" + p).hidden = (p !== nombre);
  document.querySelectorAll("#nav button").forEach(b =>
    b.setAttribute("aria-current", b.dataset.p === nombre));

  if (nombre === "cuenta") {
    const propios = reportes.filter(r => r.numControl === sesion.numControl).length;
    $("cMisReportes").textContent = `Has enviado ${propios} reporte${propios === 1 ? "" : "s"}.`;
  }
  window.scrollTo(0, 0);
}

// ===== Inicio =====
function conectarEventos() {
  $("formRegistro").addEventListener("submit", registrar);
  $("formLogin").addEventListener("submit", entrar);
  $("irLogin").addEventListener("click", () => cambiarFormularioAcceso(false));
  $("irRegistro").addEventListener("click", () => cambiarFormularioAcceso(true));
  $("btnSalir").addEventListener("click", cerrarSesion);

  $("lugar").addEventListener("change", alternarCampoOtro);
  $("tipo").addEventListener("change", mostrarEstimado);
  $("duracion").addEventListener("change", mostrarEstimado);
  $("foto").addEventListener("change", cargarFoto);
  $("btnUbi").addEventListener("click", pedirUbicacion);
  $("btnEnviar").addEventListener("click", enviarReporte);

  $("lista").addEventListener("click", accionEnLista);
  $("btnBorrar").addEventListener("click", borrarTodo);
  document.querySelectorAll("#nav button").forEach(b =>
    b.addEventListener("click", () => irA(b.dataset.p)));
}

function iniciar() {
  $("instituto").textContent = INSTITUTO;
  llenarOpciones();
  mostrarEstimado();
  limpiarFormulario();
  conectarEventos();

  const sesionValida = sesion && usuarios.some(u => u.numControl === sesion.numControl);
  if (sesionValida) mostrarApp();
  else $("p-auth").hidden = false;
}

iniciar();
