'use strict';

// Corte móvil / escritorio de la suite: 768 px, el mismo de los @media de shared/ui/ y de cada app (escala de
// breakpoints en docs/PORTE-ESTILO-SGC.md). UNA definición para todos los JS (antes, cada archivo repetía su
// matchMedia con el número). Sin matchMedia (jsdom) no es ni móvil ni escritorio: cada uso decide qué hacer.
// Se carga justo después de ui.js, antes del panel y de los scripts de cada app.
const IDRPantalla = Object.freeze({
    /** ¿Pantalla de celular (< 768 px)? */
    movil: () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767.98px)').matches,
    /** ¿Pantalla de escritorio (>= 768 px)? */
    escritorio: () => typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 768px)').matches,
    /** Avisa `callback` cuando la pantalla cruza el corte (girar el aparato, achicar la ventana). */
    alCambiar(callback) {
        if (typeof window.matchMedia === 'function') {
            window.matchMedia('(max-width: 767.98px)').addEventListener('change', callback);
        }
    },
});
window.IDRPantalla = IDRPantalla;
