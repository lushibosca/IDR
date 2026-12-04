// Normas de arquitectura de SGC (docs/ARQUITECTURA.md y CLAUDE.md). Ejecutar: node --test tests/js/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const archivos = fs.readdirSync(path.join(APP, "js")).filter((f) => f.endsWith(".js")).sort();
const fuente = (f) => fs.readFileSync(path.join(APP, "js", f), "utf8");
const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
const sinComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\'"`])\/\/[^\n]*/g, "$1");

// Tope de líneas: 500. Estos archivos ya lo pasaban al fijar la norma: no pueden crecer (al partirlos, bajar el número
// o borrar la entrada cuando queden por debajo de 500).
const MAX_LINEAS = 500;
const TOPES = {
  "animaciones.js": 653,
  "app.js": 1583,
  "busqueda.js": 525,
  "comun.js": 1778,
  "datos-puro.js": 1242,
  "favoritos.js": 501,
  "produccion.js": 1618,
  "resumen.js": 1072,
  "stock-catalogos.js": 802,
  "stock-listar.js": 594,
  "stock-puro.js": 1011,
  "stock.js": 1819,
};

test("cada js/ respeta su tope de líneas (500, o el congelado si ya lo pasaba)", () => {
  const pasados = [];
  for (const f of archivos) {
    const n = fuente(f).split("\n").length - 1;
    const tope = TOPES[f] ?? MAX_LINEAS;
    if (n > tope) pasados.push(`${f}: ${n} > ${tope}`);
  }
  assert.deepEqual(pasados, []);
});

test("los topes congelados no sobran: archivo que bajó de 500 sale de la lista, y el tope no queda holgado", () => {
  const sobran = [];
  for (const [f, tope] of Object.entries(TOPES)) {
    const n = fuente(f).split("\n").length - 1;
    if (n <= MAX_LINEAS) sobran.push(`${f} ya tiene ${n} líneas: quitarlo de TOPES`);
    else if (n < tope) sobran.push(`${f} tiene ${n} líneas: bajar su tope de ${tope} a ${n}`);
  }
  assert.deepEqual(sobran, []);
});

test("index.html carga cada js/ una vez y no queda ninguno huérfano", () => {
  const cargados = [...html.matchAll(/<script src="js\/([^"?]+)/g)].map((m) => m[1]);
  assert.deepEqual(cargados.filter((f, i) => cargados.indexOf(f) !== i), [], "repetidos");
  assert.deepEqual(archivos.filter((f) => !cargados.includes(f)), [], "sin <script>");
  assert.deepEqual(cargados.filter((f) => !archivos.includes(f)), [], "<script> sin archivo");
});

test("los bloques PURO no tocan DOM, storage ni red (el reloj y los efectos se inyectan)", () => {
  const prohibido = /\b(document|localStorage|sessionStorage|navigator|XMLHttpRequest)\b|\bfetch\s*\(/;
  const malos = [];
  let bloques = 0;
  for (const f of archivos) {
    const re = /\/\/ ==== ([^\r\n]*?PURO) BEGIN ====\r?\n([\s\S]*?)\/\/ ==== \1 END ====/g;
    let m;
    while ((m = re.exec(fuente(f)))) {
      bloques++;
      // El reporte arma el texto de un documento aparte (su `<script>` de orden por columnas nombra `document`): es dato, no código del bloque
      const hit = sinComentarios(m[2]).match(m[1] === "STOCK REPORTE PURO" ? /\b(localStorage|sessionStorage|navigator|XMLHttpRequest)\b|\bfetch\s*\(/ : prohibido);
      if (hit) malos.push(`${f} · ${m[1]}: ${hit[0]}`);
    }
  }
  assert.ok(bloques > 20, "no se encontraron los bloques PURO");
  assert.deepEqual(malos, []);
});

test("cada marcador BEGIN tiene su END", () => {
  const malos = [];
  for (const f of archivos) {
    const s = fuente(f);
    for (const m of s.matchAll(/\/\/ ==== (.+?) BEGIN ====/g)) {
      if (!s.includes(`// ==== ${m[1]} END ====`)) malos.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepEqual(malos, []);
});

test("sin sinks de HTML ni ejecución dinámica: innerHTML, outerHTML, insertAdjacentHTML, document.write, eval, new Function", () => {
  const sink = /\.(innerHTML|outerHTML)\b|insertAdjacentHTML|document\.write\s*\(|\beval\s*\(|new Function\s*\(/;
  const malos = archivos.filter((f) => sink.test(sinComentarios(fuente(f))));
  assert.deepEqual(malos, []);
});

test("index.html sin handlers inline ni scripts inline (CSP script-src 'self')", () => {
  assert.doesNotMatch(html, /\son[a-z]+\s*=\s*["']/i);
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>\s*\S/);
});

test("las claves de localStorage llevan el prefijo sgc2/ (la suite comparte el origen)", () => {
  // Todo acceso pasa por PREFIJO_ALMACEN (comun.js), por CLAVE (api-local.js) o por 'sgc2/' + ... (preload.js).
  assert.match(fuente("comun.js"), /const PREFIJO_ALMACEN = 'sgc2\/';/);
  assert.match(fuente("api-local.js"), /const CLAVE = 'sgc2\//);
  const malos = [];
  for (const f of archivos) {
    const s = sinComentarios(fuente(f));
    for (const m of s.matchAll(/localStorage\.(?:setItem|getItem|removeItem)\(\s*([^,)]+)/g)) {
      const arg = m[1].trim();
      const ok = /^(PREFIJO_ALMACEN\b|CLAVE$|'sgc2\/')/.test(arg);
      if (!ok) malos.push(`${f}: ${arg}`);
    }
  }
  assert.deepEqual(malos, []);
});

test("móvil: las filas .row de la página no se salen del ancho (margen lateral 0 en #app-main-row y #dashboard-fila)", () => {
  // El .row trae margen de -12 px y el contenedor solo 8 px de padding: 4 px de desborde = scroll horizontal y saltos de lo fijo.
  // Medido en un navegador; acá se vigila que las dos filas que lo causaban sigan corregidas en la hoja.
  // #app-main-row es del esqueleto común (../shared/ui/esqueleto.css); #dashboard-fila, de SGC (css/app/estructura.css)
  const movilDe = (rel) => { const css = fs.readFileSync(path.join(APP, rel), "utf8"); return css.slice(css.indexOf("@media (max-width: 767.98px)")); };
  const movil = movilDe("../shared/ui/esqueleto.css") + movilDe("css/app/estructura.css");
  for (const id of ["#app-main-row", "#dashboard-fila"]) {
    assert.match(movil, new RegExp(`${id}\\s*\\{[^}]*margin-right:\\s*0;[^}]*margin-left:\\s*0;`), `${id} sin margen lateral 0`);
    assert.ok(html.includes(`id="${id.slice(1)}"`), `${id} no está en index.html`);
  }
});

// Guardas `typeof X === 'function'` / `typeof X !== 'undefined'`: solo para lo que define un script que se carga DESPUÉS
// (o que se define solo si su pantalla existe). Para lo de antes, X ya existe y la guarda (a veces con un respaldo al
// lado) es código muerto que esconde de quién depende el archivo y tapa un error de orden de carga. Los bloques con
// marcadores sí pueden tenerlas: los tests de node los cargan aislados. (Como en cctv.)
const DEFINIDOS_SI_HAY_PANTALLA = new Set([
  "abrirModalDispositivo",   // stock.js: su IIFE sale sin la pestaña Activos
  "historialMostrar",        // auditoria-bd.js: sale sin el formulario de Auditoría > Base de datos
]);

test("ninguna guarda typeof protege lo que ya se cargó", () => {
  const orden = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]);
  const texto = (src) => fs.readFileSync(path.join(APP, src), "utf8");
  const define = new Map();
  const anotar = (n, src) => { if (n && !define.has(n)) define.set(n, src); };
  for (const src of orden) {
    const t = texto(src);
    for (const m of t.matchAll(/^(?:async\s+)?function\s+(\w+)|^(?:const|let|var|class)\s+(\w+)/gm)) anotar(m[1] || m[2], src);
    for (const m of t.matchAll(/window\.(\w+)\s*=(?!=)/g)) anotar(m[1], src);
    for (const m of t.matchAll(/Object\.assign\(window,\s*\{([^}]*)\}\)/g)) {
      for (const n of m[1].split(",")) anotar(n.split(":")[0].trim(), src);
    }
    for (const m of t.matchAll(/Object\.defineProperty\(window, '(\w+)'/g)) anotar(m[1], src);
  }
  const sobran = [];
  for (const src of orden.filter((s) => s.startsWith("js/"))) {
    const sinBloques = texto(src).replace(/\/\/ ==== ([^\n]+) BEGIN ====[\s\S]*?\/\/ ==== \1 END ====/g, "");
    for (const m of sinBloques.matchAll(/typeof (?:window\.)?(\w+) (?:=== 'function'|[!=]== 'undefined')/g)) {
      const d = define.get(m[1]);
      if (d && d !== src && orden.indexOf(d) < orden.indexOf(src) && !DEFINIDOS_SI_HAY_PANTALLA.has(m[1])) {
        sobran.push(`${src}: ${m[1]} (de ${d})`);
      }
    }
  }
  assert.deepEqual(sobran, []);
});
