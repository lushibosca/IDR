// Sección plegable que recuerda su estado en una preferencia (uiColapsoPersistente, js/comun-colapso.js):
// la usan las secciones del panel Estado. La misma de cctv.
import test from "node:test";
import assert from "node:assert/strict";
import { cargarBloque } from "./_bloque.mjs";

function nodo(clases = []) {
  const c = new Set(clases), attrs = new Map(), escuchas = new Map();
  return {
    classList: {
      contains: (x) => c.has(x),
      toggle: (x, si) => { if (si) c.add(x); else c.delete(x); },
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k),
    addEventListener: (t, f) => escuchas.set(t, f),
    disparar: (t, ev = {}) => {
      const e = { prevenido: false, frenado: false, preventDefault() { this.prevenido = true; },
        stopPropagation() { this.frenado = true; }, ...ev };
      escuchas.get(t)(e);
      return e;
    },
  };
}

function entorno(guardado = {}) {
  const local = new Map(Object.entries(guardado)), escritas = [], alAplicar = new Map();
  const storage = { get: (k) => (local.has(k) ? local.get(k) : null) };
  const preferencias = {
    set: (k, v) => { local.set(k, v); escritas.push([k, v]); },
    alAplicar: (k, f) => alAplicar.set(k, f),
  };
  const { uiColapsoPersistente } = cargarBloque("comun-colapso.js", "COMUN COLAPSO", { storage, preferencias, String },
    ["uiColapsoPersistente"]);
  return { uiColapsoPersistente, local, escritas, alAplicar };
}

test("sin nada guardado queda abierta; con '1' guardado, contraída (y el toggle lo dice)", () => {
  const { uiColapsoPersistente } = entorno({ "cctv:y": "1" });
  const a = nodo(), ta = nodo(), b = nodo(["show"]), tb = nodo();
  uiColapsoPersistente(a, ta, "cctv:x");
  uiColapsoPersistente(b, tb, "cctv:y");
  assert.equal(a.classList.contains("show"), true);
  assert.equal(ta.getAttribute("aria-expanded"), "true");
  assert.equal(ta.classList.contains("collapsed"), false);
  assert.equal(b.classList.contains("show"), false);
  assert.equal(tb.getAttribute("aria-expanded"), "false");
  assert.equal(tb.classList.contains("collapsed"), true);
});

test("el clic, Enter y Espacio alternan y lo guardan como preferencia ('1' = contraída); otra tecla no", () => {
  const { uiColapsoPersistente, escritas } = entorno();
  const c = nodo(), t = nodo();
  uiColapsoPersistente(c, t, "cctv:x");
  t.disparar("click");
  assert.equal(c.classList.contains("show"), false);
  assert.deepEqual(escritas.at(-1), ["cctv:x", "1"]);
  assert.equal(t.disparar("keydown", { key: "Enter" }).prevenido, true);
  assert.equal(c.classList.contains("show"), true);
  assert.deepEqual(escritas.at(-1), ["cctv:x", "0"]);
  t.disparar("keydown", { key: " " });
  assert.equal(c.classList.contains("show"), false);
  t.disparar("keydown", { key: "a" });
  assert.equal(escritas.length, 3);
});

test("`ignorar()` frena el clic (el que suelta un arrastre de reubicación) sin guardar nada", () => {
  const { uiColapsoPersistente, escritas } = entorno();
  let arrastrando = true;
  const c = nodo(), t = nodo();
  uiColapsoPersistente(c, t, "cctv:x", { ignorar: () => arrastrando });
  const e = t.disparar("click");
  assert.equal(e.prevenido && e.frenado, true);
  t.disparar("keydown", { key: "Enter" });
  assert.equal(c.classList.contains("show"), true);
  assert.equal(escritas.length, 0);
  arrastrando = false;
  t.disparar("click");
  assert.equal(c.classList.contains("show"), false);
});

test("al llegar las preferencias de la persona se vuelve a aplicar lo guardado", () => {
  const { uiColapsoPersistente, local, alAplicar } = entorno();
  const c = nodo(), t = nodo();
  uiColapsoPersistente(c, t, "cctv:x");
  local.set("cctv:x", "1");
  alAplicar.get("cctv:x")();
  assert.equal(c.classList.contains("show"), false);
});

test("sin la sección o sin su toggle no hace nada", () => {
  const { uiColapsoPersistente, alAplicar } = entorno();
  uiColapsoPersistente(null, nodo(), "cctv:x");
  uiColapsoPersistente(nodo(), null, "cctv:x");
  assert.equal(alAplicar.size, 0);
});
