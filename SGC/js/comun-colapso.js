// Sección plegable que recuerda su estado en una preferencia (uiColapsoPersistente): la usan las secciones del panel
// Estado (resumen.js). La misma de cctv (static/comun-ui.js). Se carga justo después de comun-orden.js.

// ==== COMUN COLAPSO BEGIN ====
/** Sección que abre y cierra su `toggle` (clic, Enter o Espacio) y que recuerda el estado en la preferencia `clave`
 *  ('1' = contraída). `colapso` lleva `.show` abierta; el toggle, `aria-expanded` y `.collapsed` (el chevron si es un
 *  botón de acordeón). Se aplica al iniciar y cada vez que llegan las preferencias de la persona. `ignorar()` true = ese
 *  clic no cuenta (el que suelta un arrastre de reubicación del panel Estado). */
function uiColapsoPersistente(colapso, toggle, clave, { ignorar = () => false } = {}) {
    if (!colapso || !toggle) return;
    const pintar = (abierta) => {
        colapso.classList.toggle('show', abierta);
        toggle.classList.toggle('collapsed', !abierta);
        toggle.setAttribute('aria-expanded', String(abierta));
    };
    const aplicar = () => pintar(storage.get(clave) !== '1');
    const alternar = () => {
        const abierta = !colapso.classList.contains('show');
        pintar(abierta);
        preferencias.set(clave, abierta ? '0' : '1');
    };
    aplicar();
    preferencias.alAplicar(clave, aplicar);
    toggle.addEventListener('click', (e) => {
        if (ignorar()) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        alternar();
    });
    toggle.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!ignorar()) alternar();
    });
}
// ==== COMUN COLAPSO END ====
