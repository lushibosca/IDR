// Columnas de la lista de Activos: cuáles hay y en qué orden, cuáles se ven (menú «Columnas»: también la imagen; queda al
// menos una), cómo se ordena por cada una y lo que arman su encabezado («A / B» en dos líneas) y la celda Rack / Puerto.
// Se carga después de stock-puro.js y antes de stock.js, que lo usa; no depende de stock.js.
// ==== STOCK COLUMNAS PURO BEGIN ====
// Columnas ordenables de la lista de Activos: clave del encabezado -> los dos textos de su celda (el principal y el de abajo,
// que desempata). Lo vacío va siempre al final, en cualquier sentido.
const STOCK_COLUMNAS_ORDEN = new Map([
    ['tipo', (d, etiquetas) => [stockTipoTexto(d, etiquetas), stockCondicionTexto(d.condicion)]],
    ['mac', (d) => [d.mac || '', d.serie || '']],
    ['modelo', (d) => [d.modelo || '', d.marca || '']],
    ['patrimonio', (d) => [d.patrimonio || '', d.firmware || '']],
    ['ubicacion', (d) => [(d.instalacion && (d.instalacion.descripcion || d.instalacion.ip)) || '',
        d.instalacion ? stockUbicacionTexto(d.instalacion) : '']],
    ['rack', (d) => [stockRackTexto(d.instalacion && d.instalacion.rack),
        stockPuertoTexto(d.instalacion && d.instalacion.puerto)]],
    ['comentario', (d) => [[d.comentario, d.instalacion && d.instalacion.comentario].filter(Boolean).join(' | '), '']],
]);

// Orden de las columnas de la lista de Activos (la imagen siempre va primera y no se mueve): lo que eligió la persona
// (arreglo, o su JSON guardado) y, lo que no nombra o repite, en el orden de fábrica. Siempre devuelve todas, una vez.
function stockOrdenColumnas(guardado) {
    let lista = guardado;
    if (typeof lista === 'string') {
        try { lista = JSON.parse(lista); } catch (e) { lista = []; }
    }
    const claves = [...STOCK_COLUMNAS_ORDEN.keys()];
    const elegidas = Array.isArray(lista) ? lista.filter((c, i) => claves.includes(c) && lista.indexOf(c) === i) : [];
    return [...elegidas, ...claves.filter(c => !elegidas.includes(c))];
}

const STOCK_COLUMNA_IMAGEN = 'imagen';
// Todas las columnas de la lista en el orden de fábrica (la imagen primera): las que se pueden ocultar
const STOCK_COLUMNAS_TODAS = [STOCK_COLUMNA_IMAGEN, ...STOCK_COLUMNAS_ORDEN.keys()];

// Columnas visibles en el orden elegido («imagen» primera si está visible; nunca queda vacía: `ocultosVigentes`)
function stockColumnasVisibles(orden, ocultas) {
    const todas = [STOCK_COLUMNA_IMAGEN, ...stockOrdenColumnas(orden)];
    const quitadas = new Set(ocultosVigentes(ocultas, todas));
    return todas.filter(c => !quitadas.has(c));
}

// Orden de columnas tras arrastrar una visible: las visibles en su orden nuevo y cada oculta en el lugar que tenía
// (al volver a mostrarla aparece donde estaba, no al final).
function stockOrdenTrasArrastre(ordenPrevio, visiblesNuevas) {
    const previo = stockOrdenColumnas(ordenPrevio);
    const nuevas = (Array.isArray(visiblesNuevas) ? visiblesNuevas : []).filter(c => previo.includes(c));
    const cola = [...nuevas];
    return stockOrdenColumnas(previo.map(c => (nuevas.includes(c) ? cola.shift() : c)));
}

// Divide un título de columna «A / B» en sus líneas (sin «/», queda una sola línea)
function stockLineasTituloColumna(titulo) {
    const texto = String(titulo || '').trim();
    if (!texto) return [];
    return texto.split(/\s*\/\s*/).filter(Boolean);
}

// Siguiente orden al tocar una columna: sin orden -> asc -> desc -> sin orden (vuelve al orden natural)
function stockSiguienteOrden(columnaActual, dirActual, columna) {
    return uiSiguienteOrden(columnaActual, dirActual, columna, STOCK_COLUMNAS_ORDEN);
}

// Comparador de una columna (`dir`: 'asc' | 'desc'), o null si la columna no se ordena
function stockComparadorColumna(columna, dir, etiquetasTipo = new Map()) {
    const claves = STOCK_COLUMNAS_ORDEN.get(columna);
    if (!claves) return null;
    const signo = dir === 'desc' ? -1 : 1;
    return (a, b) => {
        const [a1, a2] = claves(a, etiquetasTipo);
        const [b1, b2] = claves(b, etiquetasTipo);
        if (!a1 !== !b1) return a1 ? -1 : 1;
        return signo * (stockCompararTexto(a1, b1) || stockCompararTexto(a2, b2));
    };
}
// ==== STOCK COLUMNAS PURO END ====

// Contenido de un encabezado de la lista: «A / B» en dos líneas (la de abajo atenuada). Devuelve dónde va la flecha de
// orden (el contenedor del título, para que quede a su lado), o el propio `th` si no tiene título.
function stockContenidoEncabezado(th, titulo) {
    const lineas = stockLineasTituloColumna(titulo);
    if (!lineas.length) return th;
    const wrap = uiNodo('span', 'stock-th-contenido');
    const txt = uiNodo('span', 'stock-th-lineas');
    lineas.forEach((linea, i) => txt.appendChild(uiNodo('span', i > 0 ? 'stock-th-sub' : '', linea)));
    wrap.appendChild(txt);
    th.appendChild(wrap);
    return wrap;
}

// Una línea de una celda de la lista: el texto (con su title, que lo muestra entero si se trunca) o `vacio` sin title
function stockLineaCelda(texto, clase, vacio = STOCK_ND) {
    const div = uiNodo('div', clase, texto || vacio);
    if (texto) div.title = texto;
    return div;
}

const STOCK_LINEA_MONO = 'seleccionable font-monospace text-nowrap stock-celda-truncate';
const STOCK_LINEA_MONO_SECUNDARIA = `${STOCK_LINEA_MONO} text-secondary small`;

// Celda de dos líneas (el dato principal arriba, el secundario abajo); sin ninguno de los dos, `vacio` con las clases
// `clasesVacia` sumadas a las de la celda
function stockCeldaDosLineas(td, arriba, abajo, { claseArriba, claseAbajo, clasesVacia = 'text-secondary', vacio = STOCK_ND }) {
    if (!arriba && !abajo) {
        td.textContent = vacio;
        td.classList.add(...clasesVacia.split(' '));
        return;
    }
    td.append(stockLineaCelda(arriba, claseArriba, vacio), stockLineaCelda(abajo, claseAbajo, vacio));
}

// Celda «Rack / Puerto» de una fila de la lista: el rack arriba, el puerto abajo; sin ninguno, `vacio`
function stockCeldaRack(td, d, vacio) {
    stockCeldaDosLineas(td, stockRackTexto(d.instalacion && d.instalacion.rack),
        stockPuertoTexto(d.instalacion && d.instalacion.puerto), {
            claseArriba: STOCK_LINEA_MONO, claseAbajo: STOCK_LINEA_MONO_SECUNDARIA,
            clasesVacia: 'text-secondary font-monospace', vacio,
        });
}

// Títulos y clases (ancho del `<col>`) de cada columna; `orden` = la clave de STOCK_COLUMNAS_ORDEN (la imagen no se ordena)
const STOCK_COLUMNAS_LISTA = new Map([
    [STOCK_COLUMNA_IMAGEN, { titulo: '', clase: 'col-stock-img', etiqueta: 'Imagen' }],
    ['tipo', { titulo: 'Tipo / Estado', clase: 'col-stock-tipo', orden: 'tipo' }],
    ['mac', { titulo: 'MAC / Serie', clase: 'col-stock-mac', orden: 'mac' }],
    ['modelo', { titulo: 'Modelo / Marca', clase: 'col-stock-mod', orden: 'modelo' }],
    ['patrimonio', { titulo: 'Patrimonio / Firmware', clase: 'col-stock-pat', orden: 'patrimonio' }],
    ['ubicacion', { titulo: 'Descripción / Ubicación', clase: 'col-stock-ubic', orden: 'ubicacion' }],
    ['rack', { titulo: 'Rack / Puerto', clase: 'col-stock-rack', orden: 'rack' }],
    ['comentario', { titulo: 'Comentario', clase: 'col-stock-com', orden: 'comentario' }],
]);

// `<colgroup>` de una tabla de la lista (o de la subtabla de un subgrupo) con las columnas `visibles` (claves, en su orden)
function stockColgroup(visibles) {
    const cg = document.createElement('colgroup');
    for (const clave of visibles) cg.appendChild(uiNodo('col', STOCK_COLUMNAS_LISTA.get(clave).clase));
    return cg;
}

// Encabezados de la lista en la fila `trh`: las ordenables llevan `data-sort`, `aria-sort` y la flecha según
// `ordenColumna`/`ordenDir` (se mueven con pulsación larga: stock.js)
function stockFilaEncabezados(trh, visibles, ordenColumna, ordenDir) {
    for (const clave of visibles) {
        const col = STOCK_COLUMNAS_LISTA.get(clave);
        const th = uiNodo('th', col.clase);
        const destino = stockContenidoEncabezado(th, col.titulo);
        if (col.orden) {                       // ordenable (como la tabla de Auditoría de video): flecha según el estado
            const activa = ordenColumna === col.orden;
            th.dataset.sort = col.orden;
            th.title = 'Clic: ordenar. Mantené presionado y arrastrá: mover la columna';
            th.tabIndex = 0;
            th.setAttribute('role', 'columnheader');
            th.setAttribute('aria-sort', activa ? (ordenDir === 'desc' ? 'descending' : 'ascending') : 'none');
            destino.appendChild(uiNodo('i', activa ? `bi ${ordenDir === 'desc' ? 'bi-arrow-down' : 'bi-arrow-up'} ms-1 text-primary`
                : 'bi bi-arrow-down-up ms-1 text-secondary opacity-50'));
        }
        trh.appendChild(th);
    }
}

// Menú «Columnas» (solo en la vista de lista): una casilla por columna en el orden elegido (`uiMenuVisibilidad`)
function stockPintarMenuColumnas(enLista, orden, ocultas, alElegir) {
    const wrap = document.getElementById('stock-columnas-wrap');
    if (wrap) wrap.classList.toggle('d-none', !enLista);
    const menu = document.getElementById('stock-columnas-menu');
    if (!menu) return;
    const items = [STOCK_COLUMNA_IMAGEN, ...orden].map(clave => {
        const col = STOCK_COLUMNAS_LISTA.get(clave);
        return { id: clave, etiqueta: col.etiqueta || col.titulo };
    });
    uiMenuVisibilidad(menu, items, ocultas, alElegir);
}
