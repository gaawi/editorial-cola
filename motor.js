/* Motor de dibujo, traído del kit de redes de ADAR (components/KitRedes.astro).
 *
 * Es el mismo código y las mismas medidas: lo que se ve aquí es exactamente la
 * imagen que se publica. Lo que no ha venido son los estilos «bloque» y
 * «marco» y el formato de X, porque aquí solo se aprueba y se aprueba lo que
 * de verdad se manda: Instagram y Facebook, en estilo cinta.
 *
 * Si allí cambian las medidas, hay que traer el cambio. Es la única copia.
 */
export const TAMANOS = {
  // 4:5 y no cuadrado, a propósito. La rejilla del perfil de Instagram es
  // vertical: a una imagen cuadrada le recorta 108 px por cada lado, y el
  // titular empieza a 92 px, así que se decapita. Medido, no supuesto.
  ig: [1080, 1350],
  cuadrada: [1080, 1080],
  story: [1080, 1920],
  fb: [1200, 630],
};

/**
 * El estilo con que se dibuja cada diapositiva. No se elige a capricho: lo
 * decide para qué es el post, así la rejilla tiene ritmo y de un vistazo se
 * sabe qué es cada cosa.
 *   cinta   — filete de acento y texto sobre la foto. El de siempre.
 *   bloque  — banda sólida bajo la foto. Se lee como un aviso.
 *   marco   — foto a sangre, velo y recuadro. El texto centrado.
 *   limpia  — la foto y nada más. Para cuando la foto ya lo dice todo.
 *
 * Y cuatro que rompen la retícula a propósito. No se reparten por tipo: se
 * eligen ficha a ficha, porque uno solo en la pantalla es un golpe y tres
 * seguidos son un escándalo.
 *   cifra   — el dato ocupa la imagen. La foto es el fondo del número.
 *   cartel  — tipografía a tamaño de pared y un filo de foto abajo.
 *   duo     — la foto en blanco y negro y el titular sobre un panel ámbar.
 *   tabla   — el orden de la noche, compuesto. Cifras en versales tabulares.
 *   programa — la portada del cuadernillo de mano: todo centrado y el
 *              trapecio ámbar a sangre abajo. Es el único sitio donde hay
 *              dos ámbares en pantalla, porque así es su portada de verdad:
 *              el trapecio es superficie, no señal.
 *
 * Hubo una quinta, «franja», una banda ámbar cruzada a seis grados. Se
 * quitó: el manual dice «square everywhere, including buttons», y una banda
 * torcida es lo más lejos de eso que se puede llegar.
 *
 * Las tres reglas de creartbox.nyc/brand.html que mandan aquí:
 *   · Una señal por pantalla. El ámbar se usa UNA vez, en lo que hay que
 *     leer primero. Todo lo demás baja por la escala de papel.
 *   · Se apaga con tinta, no con alfa. Nada de rgba(papel, 0.6).
 *   · Los títulos van a 0,94 de interlineado. Es su firma tipográfica.
 */
export const ESTILOS = ['cinta', 'bloque', 'marco', 'limpia', 'cifra', 'cartel', 'duo', 'tabla', 'programa', 'ambar', 'cielo'];

/** El interlineado de los titulares, que el manual fija en 0,94. */
const PLOMO = 0.94;

export function crearMotor(B) {
  const DISPLAY = B.display;
  const UI = B.ui;
  const LABEL = B.label;
  const TW = B.titleWeight;

  function rgba(hex, a) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // La escala de papel del manual. Si una marca no la trae, se cae al tono
  // entero antes que a un alfa: el alfa es justo lo que se quiere evitar.
  const TINTA = B.sobreFoto || B.overPhotoInk;
  const TINTA_MEDIA = B.sobreFotoMedio || TINTA;
  const TINTA_DIM = B.sobreFotoDim || TINTA;
  const TINTA_MUDA = B.sobreFotoMudo || TINTA_DIM;
  const FILETE = B.filete || B.ink;

  function rotulo(ctx, size, color, spacing) {
    ctx.font = `${B.labelWeight} ${size}px ${LABEL}`;
    ctx.fillStyle = color;
    try { ctx.letterSpacing = (spacing || 0) + 'px'; } catch {}
  }
  function sinEspaciado(ctx) {
    try { ctx.letterSpacing = '0px'; } catch {}
  }

  function partir(ctx, texto, maxW) {
    const palabras = String(texto).split(/\s+/);
    const lineas = [];
    let linea = '';
    for (const p of palabras) {
      const prueba = linea ? linea + ' ' + p : p;
      if (ctx.measureText(prueba).width > maxW && linea) { lineas.push(linea); linea = p; }
      else linea = prueba;
    }
    if (linea) lineas.push(linea);
    return lineas;
  }

  /** Baja el cuerpo hasta que quepa en la caja. Igual que en el kit. */
  function encajar(ctx, texto, maxW, maxH, peso, familia, inicio, minimo, plomo = 1.32) {
    let size = inicio;
    while (size > minimo) {
      ctx.font = `${peso} ${size}px ${familia}`;
      const ls = partir(ctx, texto, maxW);
      if (ls.length * size * plomo <= maxH) return { size, lines: ls };
      size -= 2;
    }
    ctx.font = `${peso} ${minimo}px ${familia}`;
    return { size: minimo, lines: partir(ctx, texto, maxW) };
  }

  const cacheFotos = new Map();
  function cargarFoto(src) {
    if (cacheFotos.has(src)) return cacheFotos.get(src);
    const p = new Promise((res, rej) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('no se pudo cargar la imagen'));
      img.src = src;
    });
    cacheFotos.set(src, p);
    return p;
  }

  /**
   * El titular con el corte de display de brand.html. En la web, Literata va a
   * `opsz 72`; el canvas no aplica el tamaño óptico automático y dibuja el
   * corte de texto, más ancho y de trazo grueso. No hay forma de pasarle un
   * `font-variation-settings`, así que se piden a Google Fonts las instancias
   * ya fijadas en 72 y se registran con otro nombre de familia para que no
   * pisen a la variable.
   */
  async function registrarDisplayFijo() {
    const pin = B.displayPin;
    if (!pin || !pin.href || !pin.family || typeof document === 'undefined') return;
    const id = 'display-fijo-' + pin.family.replace(/\W+/g, '-');
    if (!document.getElementById(id)) {
      try {
        const css = await (await fetch(pin.href)).text();
        const st = document.createElement('style');
        st.id = id;
        st.textContent = css.replace(/font-family:\s*[^;]+;/g, `font-family: '${pin.family}';`);
        document.head.appendChild(st);
      } catch { return; /* sin red: se queda la familia normal, que ya viene detrás */ }
    }
    try {
      await Promise.all([`${TW} 64px "${pin.family}"`, `italic 400 32px "${pin.family}"`].map((f) => document.fonts.load(f)));
    } catch {}
  }

  let fuentesListas = null;
  function asegurarFuentes() {
    if (fuentesListas) return fuentesListas;
    fuentesListas = (async () => {
      if (!document.fonts || !document.fonts.load) return;
      try { await Promise.all((B.fontLoads || []).map((f) => document.fonts.load(f))); } catch {}
      await registrarDisplayFijo();
    })();
    return fuentesListas;
  }

  /** La foto recortada «cover» dentro de un rectángulo, sin salirse. */
  /**
   * Dónde está lo que hay que ver. Recortar siempre por el centro va bien
   * en 4:5 y fatal en 9:16: de una foto apaisada se queda una columna
   * estrecha, y en una foto de concierto esa columna suele ser pared negra.
   *
   * En un escenario lo que importa es lo que está iluminado, así que se
   * busca el centro de masas del brillo y se recorta por ahí. Si el servidor
   * de la foto no manda cabeceras CORS no se pueden leer los píxeles: en ese
   * caso se vuelve al centro, que es lo que había.
   */
  const focos = new Map();
  function focoDe(img) {
    const clave = img.src;
    if (focos.has(clave)) return focos.get(clave);
    let foco = { x: 0.5, y: 0.5 };
    try {
      const n = 48;
      const c = document.createElement('canvas');
      c.width = n; c.height = n;
      const cx = c.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, n, n);
      const d = cx.getImageData(0, 0, n, n).data;
      let sx = 0, sy = 0, total = 0;
      for (let i = 0; i < n * n; i++) {
        const l = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
        // Al cubo: así un foco de luz pesa mucho más que una pared gris y el
        // encuadre va al sujeto y no al promedio de la sala.
        const peso = l * l * l;
        sx += (i % n) * peso; sy += Math.floor(i / n) * peso; total += peso;
      }
      if (total > 0) {
        // Se tira hacia la luz solo a medias: entera se come los bordes.
        foco = {
          x: 0.5 + (sx / total / (n - 1) - 0.5) * 0.7,
          y: 0.5 + (sy / total / (n - 1) - 0.5) * 0.7,
        };
      }
    } catch { /* foto de otro dominio sin CORS: al centro */ }
    focos.set(clave, foco);
    return foco;
  }

  async function foto(ctx, src, x, y, w, h, fx, fy, zoom = 1) {
    if (!src) return false;
    try {
      const img = await cargarFoto(src);
      if (fx === undefined || fy === undefined) {
        const f = focoDe(img);
        if (fx === undefined) fx = f.x;
        if (fy === undefined) fy = f.y;
      }
      // `zoom` mayor que 1 se acerca: hay planos generales en los que el
      // grupo sale lejísimos y el recorte 4:5 no basta para arreglarlo.
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (zoom || 1);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      const ox = Math.min(0, Math.max(w - dw, -(dw - w) * fx));
      const oy = Math.min(0, Math.max(h - dh, -(dh - h) * fy));
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.drawImage(img, x + ox, y + oy, dw, dh);
      ctx.restore();
      return true;
    } catch { return false; }
  }

  /**
   * Pasa a dos tintas lo que ya esté pintado en ese rectángulo: las sombras
   * al color oscuro y las luces al claro. Se hace con modos de fusión y no
   * con `ctx.filter` porque el filtro de canvas llegó tarde a WebKit y el
   * móvil desde el que se aprueba esto es un iPhone.
   *   «saturation» coge la saturación del origen —cero— y conserva la
   *   luminosidad de lo de abajo, así que deja la foto en gris.
   */
  function duotono(ctx, x, y, w, h, sombra, luz) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = 'hsl(0, 0%, 50%)'; ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = luz; ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = sombra; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  /** El cuerpo más grande con el que una sola línea cabe a lo ancho. */
  function aLoAncho(ctx, texto, maxW, maxH, peso, familia) {
    let size = Math.min(Math.round(maxW * 0.5), Math.round(maxH / 0.74));
    ctx.font = `${peso} ${size}px ${familia}`;
    while (ctx.measureText(texto).width > maxW && size > 24) {
      size -= 4;
      ctx.font = `${peso} ${size}px ${familia}`;
    }
    return size;
  }

  /**
   * Dibuja una diapositiva en el canvas que se le pase.
   * `fmt` es 'ig', 'story' o 'fb'; `post` trae la foto y `slide` el texto.
   */
  async function dibujar(canvas, post, slide, idx, total, fmt, estilo = 'cinta') {
    // `sinMarca`: posts que no pueden llevar la marca (proyectos aparte).
    const SELLO = post.sinMarca ? '' : B.stamp;
    const SITIO = post.sinMarca ? '' : B.site;
    const [W, H] = TAMANOS[fmt];
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    await asegurarFuentes();

    // El manual fija el tracking de los titulares (CreArtBox: -0.015em) y el
    // canvas no lo hereda de ninguna hoja de estilo. Se aplica al asignar la
    // fuente: cada vez que `ctx.font` lleva la familia de display, el
    // espaciado baja con ella, y con cualquier otra vuelve a cero. Los rótulos
    // fijan su espaciado después de la fuente, así que no se pisan.
    if (B.displayTracking) {
      const desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
      const familia = String(DISPLAY).split(',')[0].trim();
      Object.defineProperty(ctx, 'font', {
        configurable: true,
        get() { return desc.get.call(this); },
        set(v) {
          desc.set.call(this, v);
          const px = /(\d+(?:\.\d+)?)px/.exec(String(v));
          try { this.letterSpacing = px && String(v).includes(familia) ? (B.displayTracking * parseFloat(px[1])) + 'px' : '0px'; } catch {}
        },
      });
    }

    // El encuadre que pida la ficha. Sin nada, el foco automático y sin zoom.
    // Y si un formato pide otro (la historia corta por los lados), el suyo.
    const enc = (post.encuadres && post.encuadres[fmt]) || post.encuadre || {};
    const FX = enc.x, FY = enc.y, ZOOM = enc.zoom || 1;

    const pad = Math.round(W * 0.085);
    const rotSize = Math.max(13, Math.round(W * 0.019));
    // El 9:16 vale para Stories y para TikTok: el margen se calcula para la
    // peor de las dos interfaces, que es TikTok.
    const safeBottom = fmt === 'story' ? Math.round(H * 0.18) : 0;
    const safeTop = fmt === 'story' ? Math.round(H * 0.09) : 0;
    const safeRight = fmt === 'story' ? Math.round(W * 0.16) : 0;

    // Las pegatinas van encima de todo y solo en historias. En el muro no
    // pintan nada: una pegatina es de las que duran un día.
    // Logo de quien financia o apoya, cuando la ficha lo pide (`logo`):
    // { src, diapositivas: [1], historia: true }. Abajo a la derecha, sobre
    // una placa blanca para que se lea en cualquier fondo.
    async function logo(enEsta, fondo, sobreFoto = false) {
      const L = post.logo;
      if (!L || !L.src || !enEsta) return;
      try {
        // Logos go without a plate: a white version over photos (srcOscuro), the normal one on light or yellow.
        const img = await cargarFoto(sobreFoto && L.srcOscuro ? L.srcOscuro : L.src);
        // Los logos institucionales son tiras anchas (escudo + nombre): a un
        // 16 % del ancho no se leían. Las tiras, más grandes que un logo cuadrado.
        const tira = img.naturalWidth / img.naturalHeight > 2.5;
        const ancho = Math.round(W * (fmt === 'story' ? (tira ? 0.40 : 0.20) : (tira ? 0.34 : 0.16)));
        const alto = Math.round(ancho * img.naturalHeight / img.naturalWidth);
        const x = W - pad - ancho - (fmt === 'story' ? safeRight * 0 : 0);
        // `fondo`: dónde acaba por abajo, si hay pegatinas que no debe tapar.
        const y = (fondo ?? (fmt === 'story' ? H - safeBottom : H - Math.round(pad * 1.35))) - alto;
        ctx.drawImage(img, x, y, ancho, alto);
      } catch { /* sin logo antes que sin imagen */ }
    }

    // CreArtBox's signature (B.firma = 'trapecio'): the sticker lines go centered and
    // straight inside an amber trapezoid, like the cover of its printed program.
    // From the top edge it bleeds and opens upwards; lower down it floats.
    // Over a photo the trapezoid goes at the bottom, bleeding off the edge
    // like the program cover: at the top it covered the heads (Nov 26).
    // The text ends above Instagram's reply bar. Returns where it starts.
    function trapecioAbajoTop() {
      const n = Math.min(3, (post.pegatinas || []).length);
      const cuerpo = Math.round(W * 0.03), paso = Math.round(cuerpo * 2.25);
      const limite = fmt === 'story' ? Math.round(H * 0.885) : H - Math.round(pad * 0.75);
      return limite - cuerpo - (n - 1) * paso - Math.round(cuerpo * 1.6);
    }
    const trapecioAbajo = () => B.firma === 'trapecio' && estilo !== 'ambar' && (post.pegatinas || []).length
      && (fmt === 'story' || (post.pegatinasMuro && fmt === 'ig' && idx === 0));

    function pegatinasTrapecio(yInicio) {
      const lineas = post.pegatinas.slice(0, 3).map((peg) => ({ texto: String(peg.texto || peg).toUpperCase(), senal: peg.senal === true }));
      const cuerpo = Math.round(W * 0.03);
      const paso = Math.round(cuerpo * 2.25);
      const esp = Math.round(cuerpo * 0.24);
      if (yInicio == null && trapecioAbajo()) {
        rotulo(ctx, cuerpo, B.onAccent || B.ink, esp);
        const ancho = Math.max(...lineas.map((l) => ctx.measureText(l.texto).width));
        sinEspaciado(ctx);
        const y0 = trapecioAbajoTop(), cx = W / 2;
        const arriba = Math.min(W - pad, ancho + Math.round(W * 0.16));
        const abajo = Math.min(W, arriba + Math.round(W * 0.2));
        ctx.beginPath();
        ctx.moveTo(cx - arriba / 2, y0); ctx.lineTo(cx + arriba / 2, y0);
        ctx.lineTo(cx + abajo / 2, H); ctx.lineTo(cx - abajo / 2, H);
        ctx.closePath(); ctx.fillStyle = B.accent; ctx.fill();
        const tinta = B.onAccent || B.ink;
        ctx.textAlign = 'center';
        lineas.forEach((l, i) => {
          const y = y0 + Math.round(cuerpo * 1.6) + cuerpo * 0.8 + i * paso;
          rotulo(ctx, cuerpo, tinta, esp);
          ctx.fillText(l.texto, cx, y);
          if (l.senal) {
            const w2 = ctx.measureText(l.texto).width;
            const raya = Math.round(W * 0.04), hueco = Math.round(W * 0.018);
            ctx.fillRect(cx - w2 / 2 - hueco - raya, y - Math.round(cuerpo * 0.36), raya, 2);
            ctx.fillRect(cx + w2 / 2 + hueco, y - Math.round(cuerpo * 0.36), raya, 2);
          }
          sinEspaciado(ctx);
        });
        ctx.textAlign = 'left';
        return y0;
      }
      rotulo(ctx, cuerpo, B.onAccent || B.ink, esp);
      const ancho = Math.max(...lineas.map((l) => ctx.measureText(l.texto).width));
      sinEspaciado(ctx);
      const sangra = yInicio == null;
      const y0 = sangra ? 0 : yInicio;
      const dentro = sangra ? safeTop + Math.round(H * 0.04) : Math.round(cuerpo * 1.5);
      const alto = dentro + paso * (lineas.length - 1) + Math.round(cuerpo * 2.1);
      const cx = W / 2;
      const abajo = Math.min(W - pad, ancho + Math.round(W * 0.2));
      const arriba = Math.min(W, abajo + Math.round(W * 0.14));
      ctx.beginPath();
      ctx.moveTo(cx - arriba / 2, y0);
      ctx.lineTo(cx + arriba / 2, y0);
      ctx.lineTo(cx + abajo / 2, y0 + alto);
      ctx.lineTo(cx - abajo / 2, y0 + alto);
      ctx.closePath();
      ctx.fillStyle = B.accent; ctx.fill();
      const tinta = B.onAccent || B.ink;
      ctx.textAlign = 'center';
      lineas.forEach((l, i) => {
        const y = y0 + dentro + cuerpo + i * paso;
        rotulo(ctx, cuerpo, tinta, esp);
        ctx.fillText(l.texto, cx, y);
        if (l.senal) {
          // The line to act on gets the two side rules of the program cover.
          const w2 = ctx.measureText(l.texto).width;
          const raya = Math.round(W * 0.04), hueco = Math.round(W * 0.018);
          ctx.fillRect(cx - w2 / 2 - hueco - raya, y - Math.round(cuerpo * 0.36), raya, 2);
          ctx.fillRect(cx + w2 / 2 + hueco, y - Math.round(cuerpo * 0.36), raya, 2);
        }
        sinEspaciado(ctx);
      });
      ctx.textAlign = 'left';
      return y0 + alto;
    }

    // Christmas trim (`adorno: 'navidad'`, asked Nov 25): a garland of warm bulbs
    // across the top and light snow. Seeded, so every render is the same.
    function navidad() {
      let semilla = 7;
      const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
      // Snow: small soft dots, denser at the top.
      for (let i = 0; i < Math.round(W * 0.12); i++) {
        const x = azar() * W, y = Math.pow(azar(), 1.6) * H;
        const r = W * (0.0018 + azar() * 0.0042);
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
        gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      }
      // Garland: two swags hanging from the top edge, with glowing bulbs.
      const colores = ['#E8433A', '#F5D72F', '#3FA65A', '#F7F1E1'];
      const cuelga = H * (fmt === 'fb' ? 0.10 : 0.045);
      const tramos = fmt === 'fb' ? 3 : 2;
      ctx.lineWidth = Math.max(2, W * 0.003); ctx.strokeStyle = 'rgba(20,16,12,0.85)';
      let n = 0;
      for (let t = 0; t < tramos; t++) {
        const x0 = (W / tramos) * t, x1 = (W / tramos) * (t + 1), cx = (x0 + x1) / 2;
        const punto = (u) => ({ x: x0 + (x1 - x0) * u, y: 4 * cuelga * u * (1 - u) + 2 });
        ctx.beginPath(); ctx.moveTo(x0, 2); ctx.quadraticCurveTo(cx, cuelga * 2, x1, 2); ctx.stroke();
        for (let k = 1; k < 6; k++) {
          const { x, y } = punto(k / 6);
          const c = colores[n++ % colores.length], r = W * 0.011;
          const halo = ctx.createRadialGradient(x, y + r, 0, x, y + r, r * 4);
          halo.addColorStop(0, c + 'AA'); halo.addColorStop(1, c + '00');
          ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y + r, r * 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + r * 1.1, r * 0.7, r, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // The brand stamp. CreArtBox's is a small amber trapezoid with its name
    // inside, like a record label's cartouche (Nov 26); ADAR keeps the text.
    // The brand stamp. CreArtBox's is a small solid amber trapezoid with the
    // exact proportions of the one on its printed program cover (top 74 % of
    // the base, height 42 % of the base), no text inside, and the name in
    // small letters beside it (Nov 26). ADAR keeps the text alone.
    function sello(x, y) {
      if (!SELLO) return;
      if (B.firma !== 'trapecio') { ctx.fillText(SELLO, x, y); return; }
      const base = Math.round(rotSize * 2.6);
      const techo = Math.round(base * 0.739), alto = Math.round(base * 0.42);
      const hueco = Math.round(rotSize * 0.7);
      const alin = ctx.textAlign;
      const txt = ctx.measureText(SELLO).width;
      const total = base + hueco + txt;
      const x0 = alin === 'center' ? x - total / 2 : alin === 'right' ? x - total : x;
      // Sits on the text's baseline, the same height as the capitals.
      const abajoY = y, arribaY = y - alto;
      const tinta = ctx.fillStyle;
      ctx.beginPath();
      ctx.moveTo(x0 + (base - techo) / 2, arribaY); ctx.lineTo(x0 + (base + techo) / 2, arribaY);
      ctx.lineTo(x0 + base, abajoY); ctx.lineTo(x0, abajoY);
      ctx.closePath();
      ctx.fillStyle = B.accent; ctx.fill();
      ctx.fillStyle = tinta;
      ctx.textAlign = 'left';
      ctx.fillText(SELLO, x0 + base + hueco, y);
      ctx.textAlign = alin;
    }

    function pegatinas(yInicio) {
      // En el muro solo si la ficha lo pide (`pegatinasMuro`): hay posts que
      // quieren el titular y los datos pegados a la foto, como la historia.
      // Solo en la portada; en Facebook nunca, que es apaisado y no cabe.
      const enMuro = post.pegatinasMuro && fmt === 'ig' && idx === 0;
      if ((fmt !== 'story' && !enMuro) || !post.pegatinas || !post.pegatinas.length) return;
      const alto = Math.round(W * 0.075);
      const cuerpo = Math.round(alto * 0.42);
      let y = yInicio ?? safeTop + Math.round(H * 0.055);
      // Sobre fondo ámbar, la pegatina de señal no se vería: va en negro.
      // CreArtBox draws its notices on sala (ink), so its signal box stays amber.
      const sobreAmbar = estilo === 'ambar' && B.firma !== 'trapecio';
      for (const peg of post.pegatinas.slice(0, 3)) {
        const texto = String(peg.texto || peg).toUpperCase();
        const senal = peg.senal === true;
        const fondoPeg = senal ? (sobreAmbar ? B.ink : B.accent) : B.paper;
        const tintaPeg = senal ? (sobreAmbar ? B.paper : (B.onAccent || B.ink)) : B.ink;
        rotulo(ctx, cuerpo, tintaPeg, Math.round(cuerpo * 0.16));
        const ancho = Math.round(ctx.measureText(texto).width + alto * 1.1);
        ctx.save();
        // Tres grados: lo justo para que se lea como algo pegado encima y no
        // como parte de la maqueta. Los bordes siguen rectos, que es la casa.
        ctx.translate(pad + ancho / 2, y + alto / 2);
        // CreArtBox: straight boxes. ADAR's are tilted, like tape.
        ctx.rotate(B.firma === 'trapecio' ? 0 : (-3 * Math.PI) / 180);
        ctx.fillStyle = fondoPeg;
        ctx.fillRect(-ancho / 2, -alto / 2, ancho, alto);
        ctx.fillStyle = tintaPeg;
        ctx.textBaseline = 'middle';
        ctx.fillText(texto, -ancho / 2 + alto * 0.55, 1);
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
        sinEspaciado(ctx);
        y += Math.round(alto * 1.35);
      }
    }

    if (slide.type === 'cover') {
      ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);

      // Ámbar: el fondo entero del color de señal, el titular grande en negro
      // y las pegatinas. Sin foto. Para avisos que tienen que saltar a la vista.
      if (estilo === 'ambar') {
        // CreArtBox: the same notice on sala (ink), and the amber goes to the trapezoid.
        const trap = B.firma === 'trapecio';
        const tinta = trap ? B.paper : (B.onAccent || B.ink);
        ctx.fillStyle = trap ? B.ink : B.accent; ctx.fillRect(0, 0, W, H);
        const conPeg = (fmt === 'story' || (post.pegatinasMuro && fmt === 'ig')) && post.pegatinas && post.pegatinas.length;
        const arriba = pad + safeTop;
        if (!conPeg) { rotulo(ctx, rotSize, tinta, Math.round(rotSize * 0.16)); sello(pad, arriba + rotSize); sinEspaciado(ctx); }
        const techo = conPeg ? safeTop + Math.round(H * 0.055) + Math.round(W * 0.075 * 1.35) * Math.min(3, post.pegatinas.length) + pad * 0.6 : arriba + rotSize * 2.4;
        // Si lleva logo, el titular le deja su hueco debajo.
        const conLogo = post.logo && post.logo.src && (fmt === 'story' ? post.logo.historia : (post.logo.diapositivas || []).includes(idx));
        const altoLogo = conLogo ? Math.round(W * (fmt === 'story' ? 0.20 : 0.16) * 1.15) + Math.round(pad * 0.5) : 0;
        const suelo = H - safeBottom - Math.round(pad * 1.4) - altoLogo;
        // The short black rule goes above the title: leave it room so it never
        // runs into the «FESTIVAL ADAR» label (it did on the wide Facebook image).
        const af = encajar(ctx, slide.title, W - pad * 2 - safeRight, (suelo - techo) * (conPeg ? 1 : 0.78), TW, DISPLAY, Math.round(W * 0.16), Math.round(W * 0.05), PLOMO);
        ctx.font = `${TW} ${af.size}px ${DISPLAY}`; ctx.fillStyle = tinta;
        const ay = suelo - af.lines.length * af.size * PLOMO + af.size * 0.82;
        // CreArtBox centers it under its centered trapezoid, like its program cover.
        const ax = pad;
        const raya = Math.round(W * 0.16);
        ctx.fillRect(pad, ay - af.size * 1.15, raya, Math.max(5, Math.round(W * 0.008)));
        af.lines.forEach((l, i) => ctx.fillText(l, ax, ay + i * af.size * PLOMO));
        if (conPeg) { rotulo(ctx, rotSize, tinta, Math.round(rotSize * 0.16)); sello(ax, H - safeBottom - Math.round(pad * 0.55)); sinEspaciado(ctx); }
        ctx.textAlign = 'left';
        pegatinas();
        await logo(post.logo && (fmt === 'story' ? post.logo.historia : (post.logo.diapositivas || []).includes(idx)));
        return;
      }

      // Cielo: la foto entera, sin velo sobre lo que importa, y el titular
      // grande arriba, donde la foto tiene aire (pared, techo). Las pegatinas,
      // si las hay, debajo del titular.
      if (estilo === 'cielo') {
        await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
        const g = ctx.createLinearGradient(0, 0, 0, H * 0.45);
        g.addColorStop(0, rgba(B.ink, 0.55)); g.addColorStop(1, rgba(B.ink, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.45);
        if (post.adorno === 'navidad') navidad();
        const arriba = pad + safeTop;
        rotulo(ctx, rotSize, B.overPhotoInk, Math.round(rotSize * 0.16));
        sello(pad, arriba + rotSize);
        sinEspaciado(ctx);
        const cf = encajar(ctx, slide.title, W - pad * 2 - safeRight, H * 0.24, TW, DISPLAY, Math.round(W * 0.15), Math.round(W * 0.06), PLOMO);
        ctx.font = `${TW} ${cf.size}px ${DISPLAY}`; ctx.fillStyle = B.overPhotoInk;
        const cy = arriba + rotSize * 2.2 + cf.size * 0.86;
        cf.lines.forEach((l, i) => ctx.fillText(l, pad, cy + i * cf.size * PLOMO));
        let finTitulo = cy + (cf.lines.length - 1) * cf.size * PLOMO + cf.size * 0.32;
        // `subtitulo`: a second, quieter line under the title (Dec 12: «Thank you»
        // and, below, «for last night's concert»).
        if (post.subtitulo) {
          const ss = encajar(ctx, post.subtitulo, W - pad * 2 - safeRight, cf.size * 1.3, '400', DISPLAY, Math.round(cf.size * 0.42), Math.round(W * 0.035), 1.1);
          ctx.font = `italic 400 ${ss.size}px ${DISPLAY}`; ctx.fillStyle = B.overPhotoInk;
          const sy = finTitulo + ss.size * 0.9;
          ss.lines.forEach((l, i) => ctx.fillText(l, pad, sy + i * ss.size * 1.1));
          finTitulo = sy + (ss.lines.length - 1) * ss.size * 1.1 + ss.size * 0.55;
        }
        ctx.fillStyle = B.accent;
        ctx.fillRect(pad, finTitulo, Math.round(W * 0.16), Math.max(5, Math.round(W * 0.008)));
        // Las pegatinas, abajo, sobre el público: arriba tapaban lo que se ve.
        const nPeg = Math.min(3, (post.pegatinas || []).length);
        // En la historia el escenario cae más abajo: se apuran hasta encima de
        // la barra de responder de Instagram (≈10 % de abajo).
        const baseY = fmt === 'story' ? Math.round(H * 0.885) : H - safeBottom - Math.round(pad * 0.9);
        const inicioPeg = baseY - nPeg * Math.round(W * 0.075 * 1.35);
        pegatinas(inicioPeg);
        // En la historia, el logo encima de las pegatinas para no taparlas.
        await logo(post.logo && (fmt === 'story' ? post.logo.historia : (post.logo.diapositivas || []).includes(idx)),
          fmt === 'story' && nPeg ? inicioPeg - Math.round(W * 0.05) : undefined, true);
        return;
      }

      // La foto y nada más.
      if (estilo === 'limpia') {
        await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
        pegatinas();
        return;
      }

      // Foto arriba, banda sólida abajo. Para fotos con mucho ruido.
      if (estilo === 'bloque') {
        const bandH = Math.round(H * (fmt === 'story' ? 0.42 : 0.46));
        await foto(ctx, post.image, 0, 0, W, H - bandH, FX, FY, ZOOM);
        ctx.fillStyle = B.ink; ctx.fillRect(0, H - bandH, W, bandH);
        ctx.fillStyle = B.accent;
        ctx.fillRect(0, H - bandH, W, Math.max(5, Math.round(W * 0.009)));

        const bTop = H - bandH + Math.round(pad * 0.75);
        rotulo(ctx, rotSize, TINTA_DIM, Math.round(rotSize * 0.16));
        sello(pad, bTop + rotSize);
        sinEspaciado(ctx);
        const bAvail = bandH - Math.round(pad * 0.75) - rotSize * 3.4 - safeBottom;
        const bfit = encajar(ctx, slide.title, W - pad * 2 - safeRight, bAvail, TW, DISPLAY, Math.round(W * 0.070), Math.round(W * 0.032), PLOMO);
        ctx.font = `${TW} ${bfit.size}px ${DISPLAY}`; ctx.fillStyle = B.paper;
        const byy = bTop + rotSize * 2.6 + bfit.size * 0.86;
        bfit.lines.forEach((l, i) => ctx.fillText(l, pad, byy + i * bfit.size * PLOMO));
        rotulo(ctx, rotSize, TINTA_MUDA, 0);
        ctx.fillText(SITIO, pad, H - Math.round(pad * 0.4) - safeBottom);
        sinEspaciado(ctx);
        return;
      }

      // Foto a sangre, velo y filete perimetral; el texto, centrado.
      if (estilo === 'marco') {
        await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
        ctx.fillStyle = rgba(B.ink, 0.52); ctx.fillRect(0, 0, W, H);
        const inset = Math.round(W * 0.05);
        ctx.strokeStyle = rgba(B.accent, 0.85);
        ctx.lineWidth = Math.max(2, Math.round(W * 0.0035));
        ctx.strokeRect(inset + safeTop * 0.2, inset + safeTop, W - inset * 2 - safeTop * 0.4, H - inset * 2 - safeTop - safeBottom);

        // Dentro del recuadro va el titular y nada más. El sello y el
        // dominio se quitaron a petición suya: ensuciaban la foto y la marca
        // ya se lee en el nombre de la cuenta, justo encima en el muro.
        const mAvail = H - safeTop - safeBottom;
        const mfit = encajar(ctx, slide.title, W - pad * 2.4 - safeRight, mAvail * 0.50, TW, DISPLAY, Math.round(W * 0.078), Math.round(W * 0.034), PLOMO);
        ctx.textAlign = 'center';
        const mBlockH = mfit.lines.length * mfit.size * PLOMO;
        const myy = safeTop + (mAvail - mBlockH) / 2 + mfit.size * 0.86;
        ctx.font = `${TW} ${mfit.size}px ${DISPLAY}`; ctx.fillStyle = B.overPhotoInk;
        mfit.lines.forEach((l, i) => ctx.fillText(l, W / 2, myy + i * mfit.size * PLOMO));
        ctx.textAlign = 'left';
        pegatinas();
        return;
      }

      // ── Los cuatro de riesgo ──────────────────────────────────────────

      // La cifra es el post. El titular no se dibuja: el número y su pie ya
      // lo dicen, y a tamaño de miniatura se lee un número antes que nada.
      if (estilo === 'cifra' && post.cifra) {
        await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
        // Dónde va el bloque. Lo decide la foto: si lo que hay que ver está
        // abajo —el público de una sala llena—, el número se sube y le deja
        // el sitio. Por defecto va abajo, que es lo habitual.
        const arriba = post.cifra.posicion === 'arriba';
        // Velo en degradado y no plano: se oscurece solo la mitad donde cae
        // el texto, y la otra respira.
        const vg = ctx.createLinearGradient(0, 0, 0, H);
        for (const [t, a] of [[0, 0.26], [0.38, 0.58], [1, 0.90]]) {
          vg.addColorStop(arriba ? 1 - t : t, rgba(B.ink, a));
        }
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

        const util = W - pad * 2 - safeRight;
        const valor = String(post.cifra.valor);
        // Grande hasta donde den el ancho y el alto: en 1200×630 manda el alto.
        const cs = aLoAncho(ctx, valor, util, H * 0.46, TW, DISPLAY);
        const pie = String(post.cifra.pie || '');
        const pf = encajar(ctx, pie, util, H * 0.22, '400', UI, Math.round(W * 0.046), Math.round(W * 0.028), 1.38);
        const pieH = pf.lines.length * pf.size * 1.38;

        // Hairline, no barra: el manual pone los filetes en 1px a su escala
        // de página (1120 de ancho), que aquí son tres.
        const ruleH2 = Math.max(2, Math.round(W * 0.0026));
        // El bloque se arma siempre igual —filete, rótulo, cifra, pie— y solo
        // cambia de dónde cuelga.
        const rotBase = arriba
          ? pad + safeTop + ruleH2 + Math.round(W * 0.030) + rotSize
          : H - pad - safeBottom - pieH - Math.round(W * 0.040) - Math.round(cs * 0.76) - Math.round(W * 0.034);
        const cifraBase = rotBase + Math.round(cs * 0.76) + Math.round(W * 0.034);

        // La única señal de la pantalla es el número. El filete y el rótulo
        // son filete y tinta dim: separan y sitúan, no gritan.
        ctx.fillStyle = FILETE;
        ctx.fillRect(pad, rotBase - rotSize - Math.round(W * 0.030), Math.round(W * 0.14), ruleH2);
        if (post.cifra.rotulo) {
          rotulo(ctx, rotSize, TINTA_DIM, Math.round(rotSize * 0.16));
          ctx.fillText(String(post.cifra.rotulo).toUpperCase(), pad, rotBase);
          sinEspaciado(ctx);
        }
        ctx.font = `${TW} ${cs}px ${DISPLAY}`; ctx.fillStyle = B.accent;
        ctx.fillText(valor, pad, cifraBase);
        ctx.font = `400 ${pf.size}px ${UI}`; ctx.fillStyle = B.overPhotoInk;
        const py = cifraBase + Math.round(W * 0.040) + pf.size * 0.86;
        pf.lines.forEach((l, i) => ctx.fillText(l, pad, py + i * pf.size * 1.38));
        pegatinas();
        return;
      }

      // Cartel: la tipografía a tamaño de pared, apoyada en un filo de foto.
      // Es el único que no enseña la foto entera, y por eso no puede ir en
      // dos fichas seguidas.
      if (estilo === 'cartel') {
        ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);
        // Sin foto es un cartel de pared de verdad: solo tipografía. Con
        // foto, un filo abajo. Lo decide la ficha trayendo imagen o no.
        const lineas = (post.cartel && post.cartel.lineas) || [];
        const conFoto = Boolean(post.image);
        const filo = Math.max(5, Math.round(W * 0.009));
        const tira = conFoto ? Math.round(H * (fmt === 'fb' ? 0.26 : 0.20)) : 0;
        if (conFoto) {
          await foto(ctx, post.image, 0, H - tira, W, tira, FX, FY, ZOOM);
          ctx.fillStyle = B.accent; ctx.fillRect(0, H - tira - filo, W, filo);
        }

        const arriba = pad + safeTop;
        rotulo(ctx, rotSize, TINTA_DIM, Math.round(rotSize * 0.16));
        sello(pad, arriba + rotSize);
        sinEspaciado(ctx);

        // Las líneas de abajo (fecha, hora, sitio) se reservan su sitio antes
        // de que el titular decida cuánto ocupa.
        // Las líneas se encogen hasta que la más larga entra de margen a
        // margen: una fecha cortada por la derecha no es un cartel.
        let lf = Math.round(W * 0.040);
        if (lineas.length) {
          const anchoUtil = W - pad * 2 - safeRight;
          while (lf > Math.round(W * 0.024)) {
            ctx.font = `400 ${lf}px ${UI}`;
            if (lineas.every((l) => ctx.measureText(String(l)).width <= anchoUtil)) break;
            lf -= 1;
          }
        }
        const altoLineas = lineas.length ? lineas.length * lf * 1.46 + Math.round(W * 0.05) : 0;
        const techo = arriba + rotSize * 2.4;
        const suelo = (conFoto ? H - tira - filo : H - safeBottom - Math.round(pad * 0.9))
          - Math.round(pad * 0.7) - altoLineas;
        const cf = encajar(ctx, slide.title, W - pad * 2 - safeRight, suelo - techo, TW, DISPLAY, Math.round(W * 0.145), Math.round(W * 0.050), PLOMO);
        ctx.font = `${TW} ${cf.size}px ${DISPLAY}`; ctx.fillStyle = B.paper;
        const cy = suelo - cf.lines.length * cf.size * PLOMO + cf.size * 0.82;
        cf.lines.forEach((l, i) => ctx.fillText(l, pad, cy + i * cf.size * PLOMO));

        if (lineas.length) {
          // Un filete de señal separa el titular de los datos. Es el único
          // ámbar de la pantalla cuando no hay foto debajo.
          const alto = Math.max(4, Math.round(W * 0.007));
          let ly = suelo + Math.round(W * 0.050);
          if (!conFoto) {
            ctx.fillStyle = B.accent;
            ctx.fillRect(pad, suelo + Math.round(W * 0.022), Math.round(W * 0.16), alto);
          }
          ctx.font = `400 ${lf}px ${UI}`;
          lineas.forEach((l, i) => {
            ctx.fillStyle = i === 0 ? B.paper : TINTA_MEDIA;
            ctx.fillText(String(l), pad, ly + lf * 0.9 + i * lf * 1.46);
          });
        }
        return;
      }

      // Foto a dos tintas y el titular en negro sobre un panel de señal que
      // se sale por la izquierda y se queda corto por la derecha. La única
      // señal de la pantalla es ese panel, así que la foto va sin color.
      if (estilo === 'duo') {
        ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);
        await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
        duotono(ctx, 0, 0, W, H, B.ink, B.paper);

        const panelW = Math.round(W * 0.86);
        const df = encajar(ctx, slide.title, panelW - pad * 1.8, H * 0.30, TW, DISPLAY, Math.round(W * 0.080), Math.round(W * 0.038), PLOMO);
        // El antetítulo, si lo hay: «Did you know?» en versalitas de rótulo
        // encima del titular, dentro del mismo panel. Sigue siendo una sola
        // señal, porque la señal es el panel entero.
        const kick = post.kicker ? String(post.kicker).toUpperCase() : '';
        const kickH = kick ? Math.round(rotSize * 2.1) : 0;
        const panelH = Math.round(kickH + df.lines.length * df.size * PLOMO + pad * 1.4);
        const panelY = H - safeBottom - Math.round(pad * 0.7) - panelH;
        ctx.fillStyle = B.accent; ctx.fillRect(0, panelY, panelW, panelH);
        let dy = panelY + Math.round(pad * 0.7);
        if (kick) {
          rotulo(ctx, rotSize, B.onAccent || B.ink, Math.round(rotSize * 0.16));
          ctx.fillText(kick, pad, dy + rotSize);
          sinEspaciado(ctx);
          dy += kickH;
        }
        ctx.font = `${TW} ${df.size}px ${DISPLAY}`; ctx.fillStyle = B.onAccent || B.ink;
        dy += df.size * 0.84;
        df.lines.forEach((l, i) => ctx.fillText(l, pad, dy + i * df.size * PLOMO));
        pegatinas();
        return;
      }

      // El orden de la noche, compuesto. No es una foto con texto encima:
      // es un documento, y por eso va sobre --foso en vez de sobre sala.
      // Autor en versalitas de rótulo, obra en Literata cursiva porque el
      // manual pide cursiva en los títulos de obra, y duración a la derecha.
      if (estilo === 'tabla' && post.tabla) {
        ctx.fillStyle = B.textBg || B.ink; ctx.fillRect(0, 0, W, H);
        const filas = post.tabla.filas || [];
        const hair = Math.max(2, Math.round(W * 0.0026));
        const util = W - pad * 2 - safeRight;
        const colCifra = W - pad - safeRight;

        let y = pad + safeTop + rotSize;
        if (post.tabla.rotulo) {
          rotulo(ctx, rotSize, TINTA_DIM, Math.round(rotSize * 0.16));
          ctx.fillText(String(post.tabla.rotulo).toUpperCase(), pad, y);
          sinEspaciado(ctx);
        }

        y += Math.round(W * 0.040);
        const tf = encajar(ctx, slide.title, util, H * 0.20, TW, DISPLAY, Math.round(W * 0.064), Math.round(W * 0.036), PLOMO);
        ctx.font = `${TW} ${tf.size}px ${DISPLAY}`; ctx.fillStyle = B.paper;
        tf.lines.forEach((l, i) => ctx.fillText(l, pad, y + tf.size * 0.82 + i * tf.size * PLOMO));
        y += tf.lines.length * tf.size * PLOMO + Math.round(W * 0.034);

        // La única señal: el filete bajo el titular. De ahí para abajo, pelo.
        ctx.fillStyle = B.accent;
        ctx.fillRect(pad, y, Math.round(W * 0.16), Math.max(3, Math.round(W * 0.005)));
        y += Math.round(W * 0.046);

        // Las filas se reparten lo que queda, con su propio aire.
        const pie = rotSize * 2.2;
        const libre = H - safeBottom - Math.round(pad * 0.8) - pie - y;
        // Las filas se comen lo que hay: una tabla con un palmo de hueco
        // debajo parece que se ha quedado a medias. Tope alto para que en
        // 1200×630 no se estiren hasta deformarse.
        const alto = Math.min(Math.round(W * 0.145), Math.floor(libre / Math.max(1, filas.length + (post.tabla.total ? 1 : 0))));
        const quienS = Math.max(12, Math.round(alto * 0.20));

        // La columna de duraciones tiene calle propia: se mide la más ancha
        // y el título de obra se compone en lo que queda. Un cuerpo para
        // todas las filas, el mayor con el que entra la obra más larga; por
        // fila quedaría disparejo y una tabla despareja no es una tabla.
        let obraS = Math.round(alto * 0.335);
        const minObra = Math.round(alto * 0.20);
        const todas = filas.map((f) => String(f.cifra))
          .concat(post.tabla.total ? [String(post.tabla.total.cifra)] : []);
        const anchoObra = () => {
          ctx.font = `600 ${obraS}px ${UI}`;
          const calle = Math.max(...todas.map((c) => ctx.measureText(c).width)) + Math.round(W * 0.045);
          return util - calle;
        };
        while (obraS > minObra) {
          const disp = anchoObra();
          ctx.font = `italic 400 ${obraS}px ${DISPLAY}`;
          if (filas.every((f) => ctx.measureText(f.que).width <= disp)) break;
          obraS -= 2;
        }
        const anchoDisp = anchoObra();

        const linea = (quien, obra, cifra, tono, pesoObra) => {
          ctx.fillStyle = FILETE; ctx.fillRect(pad, y, util, hair);
          const base = y + alto * 0.52;
          rotulo(ctx, quienS, TINTA_DIM, Math.round(quienS * 0.16));
          ctx.fillText(String(quien).toUpperCase(), pad, base - obraS * 0.72);
          sinEspaciado(ctx);
          ctx.font = `${pesoObra} ${obraS}px ${DISPLAY}`; ctx.fillStyle = tono;
          // Si aun así una obra se pasa, se aprieta a su calle en vez de
          // meterse en la de la cifra. Nunca se corta un título de obra.
          ctx.fillText(obra, pad, base + obraS * 0.44, anchoDisp);
          // La duración, a la derecha y en la de texto: son cifras tabulares.
          ctx.font = `500 ${Math.round(obraS * 0.86)}px ${UI}`;
          ctx.textAlign = 'right';
          ctx.fillText(cifra, colCifra, base + obraS * 0.44);
          ctx.textAlign = 'left';
          y += alto;
        };

        for (const f of filas) linea(f.quien, f.que, f.cifra, B.paper, `italic 400`);
        if (post.tabla.total) {
          ctx.fillStyle = FILETE; ctx.fillRect(pad, y, util, hair);
          const base = y + alto * 0.52;
          rotulo(ctx, quienS, TINTA_DIM, Math.round(quienS * 0.16));
          ctx.fillText(String(post.tabla.total.que).toUpperCase(), pad, base + obraS * 0.10);
          ctx.textAlign = 'right';
          ctx.font = `600 ${obraS}px ${UI}`; ctx.fillStyle = B.paper;
          ctx.fillText(post.tabla.total.cifra, colCifra, base + obraS * 0.10);
          ctx.textAlign = 'left';
          sinEspaciado(ctx);
          y += alto;
        }

        rotulo(ctx, rotSize, TINTA_MUDA, 0);
        ctx.fillText(SITIO, pad, H - Math.round(pad * 0.5) - safeBottom);
        sinEspaciado(ctx);
        return;
      }

      // La portada del cuadernillo. Medidas tomadas de
      // downloads/currents-2026-program.pdf: el trapecio ocupa el tercio de
      // abajo, entra un 16% por cada lado arriba y se abre hasta un 4%
      // abajo, donde sangra.
      if (estilo === 'programa') {
        ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);
        const tr = post.trapecio || {};
        // Con foto es la misma portada puesta encima de ella. La foto pone el
        // ánimo y un velo de tinta, no de alfa de papel, deja leer el texto.
        const conFoto = post.image ? await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM) : false;
        if (conFoto) {
          const v = ctx.createLinearGradient(0, 0, 0, H);
          v.addColorStop(0, rgba(B.ink, 0.5));
          v.addColorStop(0.34, rgba(B.ink, 0.2));
          v.addColorStop(0.56, rgba(B.ink, 0.4));
          v.addColorStop(0.72, rgba(B.ink, 0.68));
          v.addColorStop(1, rgba(B.ink, 0.88));
          ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        }
        const util = W - pad * 2 - safeRight;
        const centro = (W - safeRight) / 2;
        ctx.textAlign = 'center';

        const trH = Math.round(H * (fmt === 'story' ? 0.26 : 0.31));
        const trY = H - safeBottom - trH;

        let y = pad + safeTop + rotSize;
        rotulo(ctx, rotSize, B.paper, Math.round(rotSize * 0.2));
        sello(centro, y);
        sinEspaciado(ctx);

        if (post.kicker) {
          y += Math.round(H * 0.055);
          rotulo(ctx, Math.round(rotSize * 0.92), B.accent, Math.round(rotSize * 0.22));
          ctx.fillText(String(post.kicker).toUpperCase(), centro, y);
          sinEspaciado(ctx);
        }

        const lineas = (post.cartel && post.cartel.lineas) || [];
        let lf = Math.round(W * 0.036);
        while (lf > Math.round(W * 0.022)) {
          ctx.font = `400 ${lf}px ${UI}`;
          if (lineas.every((l) => ctx.measureText(String(l)).width <= util)) break;
          lf -= 1;
        }
        const altoLineas = lineas.length * lf * 1.5;

        const techo = y + Math.round(H * 0.045);
        const suelo = trY - Math.round(H * 0.05) - altoLineas;
        const pf = encajar(ctx, slide.title, util, Math.max(1, suelo - techo), TW, DISPLAY, Math.round(W * 0.155), Math.round(W * 0.055), PLOMO);
        ctx.font = `${TW} ${pf.size}px ${DISPLAY}`; ctx.fillStyle = B.paper;
        const py2 = techo + (suelo - techo - pf.lines.length * pf.size * PLOMO) / 2 + pf.size * 0.82;
        pf.lines.forEach((l, i) => ctx.fillText(l, centro, py2 + i * pf.size * PLOMO));

        ctx.font = `400 ${lf}px ${UI}`;
        lineas.forEach((l, i) => {
          ctx.fillStyle = i === 0 ? B.paper : (conFoto ? TINTA_MEDIA : TINTA_DIM);
          ctx.fillText(String(l), centro, suelo + lf * 0.9 + i * lf * 1.5);
        });

        // El trapecio. Se abre hacia abajo y sangra por abajo.
        const dentroArriba = Math.round(W * 0.16);
        const dentroAbajo = Math.round(W * 0.04);
        ctx.beginPath();
        ctx.moveTo(dentroArriba, trY);
        ctx.lineTo(W - dentroArriba, trY);
        ctx.lineTo(W - dentroAbajo, H);
        ctx.lineTo(dentroAbajo, H);
        ctx.closePath();
        ctx.fillStyle = B.accent; ctx.fill();

        const tinta = B.onAccent || B.ink;
        let ty2 = trY + Math.round(trH * 0.22);
        if (tr.rotulo) {
          rotulo(ctx, Math.round(rotSize * 1.15), tinta, Math.round(rotSize * 0.26));
          ctx.fillText(String(tr.rotulo).toUpperCase(), centro, ty2);
          sinEspaciado(ctx);
        }
        if (tr.sub) {
          ty2 += Math.round(trH * 0.14);
          ctx.font = `400 ${Math.round(W * 0.028)}px ${UI}`; ctx.fillStyle = tinta;
          ctx.fillText(String(tr.sub), centro, ty2);
        }
        if (tr.titulo) {
          ty2 += Math.round(trH * 0.26);
          ctx.font = `${TW} ${Math.round(W * 0.062)}px ${DISPLAY}`; ctx.fillStyle = tinta;
          ctx.fillText(String(tr.titulo), centro, ty2);
        }
        if (tr.pie) {
          ty2 += Math.round(trH * 0.17);
          rotulo(ctx, Math.round(rotSize * 1.05), tinta, Math.round(rotSize * 0.24));
          const t = String(tr.pie).toUpperCase();
          ctx.fillText(t, centro, ty2);
          // Los dos filetes a los lados, como en la portada.
          const w2 = ctx.measureText(t).width;
          const raya = Math.round(W * 0.055);
          const hueco = Math.round(W * 0.022);
          ctx.fillRect(centro - w2 / 2 - hueco - raya, ty2 - Math.round(rotSize * 0.3), raya, 2);
          ctx.fillRect(centro + w2 / 2 + hueco, ty2 - Math.round(rotSize * 0.3), raya, 2);
          sinEspaciado(ctx);
        }

        ctx.textAlign = 'left';
        pegatinas();
        return;
      }

      await foto(ctx, post.image, 0, 0, W, H, FX, FY, ZOOM);
      const gTop = fmt === 'story' ? H * 0.42 : H * 0.32;
      const g = ctx.createLinearGradient(0, gTop, 0, H);
      g.addColorStop(0, rgba(B.ink, 0));
      g.addColorStop(0.55, rgba(B.ink, 0.72));
      g.addColorStop(1, rgba(B.ink, 0.94));
      ctx.fillStyle = g; ctx.fillRect(0, gTop, W, H - gTop);

      const maxTitleH = H * (fmt === 'story' ? 0.30 : 0.34);
      const fit = encajar(ctx, slide.title, W - pad * 2 - safeRight, maxTitleH, TW, DISPLAY, Math.round(W * 0.072), Math.round(W * 0.034), PLOMO);
      const lineH = Math.round(fit.size * PLOMO);
      // With CreArtBox's trapezoid at the bottom, the title sits just above it.
      const conTrapecio = false;
      const baseY = H - pad - safeBottom;
      const startY = baseY - fit.lines.length * lineH + lineH * 0.8;

      ctx.fillStyle = B.accent;
      // CreArtBox's cartouche is already the signal; no rule above it.
      if (B.firma !== 'trapecio') ctx.fillRect(pad, startY - lineH * 0.8 - Math.round(rotSize * 2.2), Math.round(W * 0.09), Math.max(3, Math.round(W * 0.005)));
      // Una señal por pantalla: la lleva el filete. El sello baja a dim.
      rotulo(ctx, rotSize, TINTA_DIM, Math.round(rotSize * 0.16));
      sello(pad, startY - lineH * 0.8 - Math.round(rotSize * (B.firma === 'trapecio' ? 1.1 : 0.75)));
      sinEspaciado(ctx);

      ctx.font = `${TW} ${fit.size}px ${DISPLAY}`;
      ctx.fillStyle = B.overPhotoInk;
      fit.lines.forEach((l, i) => ctx.fillText(l, pad, startY + i * lineH));

      if (!conTrapecio) {
        rotulo(ctx, rotSize, TINTA_MUDA, 0);
        ctx.fillText(SITIO, pad, H - Math.round(pad * 0.4) - safeBottom);
        sinEspaciado(ctx);
      }
      // CreArtBox over a photo: the boxes stack just above the title, where
      // they don't cover faces (at the top they did).
      const nCajas = Math.min(3, (post.pegatinas || []).length);
      if (B.firma === 'trapecio' && nCajas) {
        const alto = Math.round(W * 0.075);
        const fondo = startY - lineH * 0.8 - Math.round(rotSize * 4.2);
        pegatinas(fondo - (nCajas - 1) * Math.round(alto * 1.35) - alto);
      } else pegatinas();
      return;
    }

    // Las de texto, cita y cierre centran su bloque en la zona segura.
    const footY = H - Math.round(pad * 0.45) - safeBottom;
    const areaTop = pad + safeTop;
    const areaH = footY - rotSize * 2.4 - areaTop;
    const maxW = W - pad * 2 - safeRight;
    const ruleH = Math.max(4, Math.round(W * 0.007));
    const gapRule = Math.round(W * 0.032);
    const gapBody = Math.round(W * 0.038);

    if (slide.type === 'cta') {
      ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);
      const cf = encajar(ctx, slide.title, maxW, areaH * 0.42, TW, DISPLAY, Math.round(W * 0.10), Math.round(W * 0.05));
      const cbf = encajar(ctx, slide.body, maxW, areaH * 0.34, '400', UI, Math.round(W * 0.042), Math.round(W * 0.026));
      const cTitleH = cf.lines.length * cf.size * 1.12;
      const cBodyH = cbf.lines.length * cbf.size * 1.42;
      const cTop = areaTop + Math.max(0, (areaH - (ruleH + gapRule + cTitleH + gapBody + cBodyH)) / 2);

      ctx.fillStyle = B.accent;
      ctx.fillRect(pad, cTop, Math.round(W * 0.16), ruleH);
      ctx.font = `${TW} ${cf.size}px ${DISPLAY}`; ctx.fillStyle = B.ctaInk;
      const cy = cTop + ruleH + gapRule + cf.size * 0.86;
      cf.lines.forEach((l, i) => ctx.fillText(l, pad, cy + i * cf.size * 1.12));
      ctx.font = `400 ${cbf.size}px ${UI}`; ctx.fillStyle = TINTA_MEDIA;
      const by = cTop + ruleH + gapRule + cTitleH + gapBody + cbf.size * 0.86;
      cbf.lines.forEach((l, i) => ctx.fillText(l, pad, by + i * cbf.size * 1.42));

      rotulo(ctx, rotSize, TINTA_MUDA, 0);
      ctx.fillText(SITIO, pad, footY);
      sinEspaciado(ctx);
      return;
    }

    if (slide.type === 'quote') {
      ctx.fillStyle = B.ink; ctx.fillRect(0, 0, W, H);
      const qf = encajar(ctx, slide.body || slide.title, maxW, areaH * 0.62, TW, DISPLAY, Math.round(W * 0.072), Math.round(W * 0.036));
      const qH = qf.lines.length * qf.size * 1.16;
      const markSize = Math.round(W * 0.20);
      const qTop = areaTop + Math.max(0, (areaH - (markSize * 0.42 + qH)) / 2);

      ctx.font = `${TW} ${markSize}px ${DISPLAY}`;
      ctx.fillStyle = rgba(B.accent, 0.22);
      ctx.fillText('“', pad - Math.round(W * 0.012), qTop + markSize * 0.62);

      ctx.font = `${TW} ${qf.size}px ${DISPLAY}`; ctx.fillStyle = B.paper;
      const qy = qTop + markSize * 0.42 + qf.size * 0.86;
      qf.lines.forEach((l, i) => ctx.fillText(l, pad, qy + i * qf.size * 1.16));

      rotulo(ctx, rotSize, B.accent, Math.round(rotSize * 0.12));
      ctx.fillText(`${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, pad, footY);
      sinEspaciado(ctx);
      return;
    }

    // type === 'text'
    // `fondoAmbar` en la ficha: las diapositivas de texto en el color de señal,
    // en negro y con el titular más grande. Más cartel, menos página.
    const ambar = !!post.fondoAmbar;
    const tBg = ambar ? B.accent : estilo === 'bloque' ? B.ink : B.textBg;
    const tTitulo = ambar ? (B.onAccent || B.ink) : estilo === 'bloque' ? B.paper : B.textTitle;
    const tCuerpo = ambar ? (B.onAccent || B.ink) : estilo === 'bloque' ? TINTA_MEDIA : B.textBody;
    const tPie = ambar ? (B.onAccent || B.ink) : estilo === 'bloque' ? TINTA_MUDA : B.textFoot;
    ctx.fillStyle = tBg; ctx.fillRect(0, 0, W, H);
    if (estilo === 'marco') {
      const tInset = Math.round(W * 0.05);
      ctx.strokeStyle = rgba(B.accent, 0.9);
      ctx.lineWidth = Math.max(2, Math.round(W * 0.0035));
      ctx.strokeRect(tInset, tInset + safeTop, W - tInset * 2, H - tInset * 2 - safeTop - safeBottom);
    }
    const tf = encajar(ctx, slide.title, maxW, areaH * (ambar ? 0.42 : 0.34), TW, DISPLAY, Math.round(W * (ambar ? 0.12 : 0.066)), Math.round(W * 0.036));
    const tTitleH = tf.lines.length * tf.size * 1.12;
    const bf = encajar(ctx, slide.body, maxW, areaH - tTitleH - ruleH - gapRule - gapBody, '400', UI, Math.round(W * 0.042), Math.round(W * 0.024));
    const tBodyH = bf.lines.length * bf.size * 1.42;
    const tTop = areaTop + Math.max(0, (areaH - (ruleH + gapRule + tTitleH + gapBody + tBodyH)) / 2);

    ctx.fillStyle = ambar ? tTitulo : B.accent;
    ctx.fillRect(pad, tTop, Math.round(W * 0.12), ruleH);
    ctx.font = `${TW} ${tf.size}px ${DISPLAY}`; ctx.fillStyle = tTitulo;
    const ty = tTop + ruleH + gapRule + tf.size * 0.86;
    tf.lines.forEach((l, i) => ctx.fillText(l, pad, ty + i * tf.size * 1.12));
    ctx.font = `400 ${bf.size}px ${UI}`; ctx.fillStyle = tCuerpo;
    const bodyTop = tTop + ruleH + gapRule + tTitleH + gapBody + bf.size * 0.86;
    bf.lines.forEach((l, i) => ctx.fillText(l, pad, bodyTop + i * bf.size * 1.42));

    rotulo(ctx, rotSize, tPie, Math.round(rotSize * 0.12));
    ctx.fillText(`${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, pad, footY);
    ctx.textAlign = 'right';
    sello(W - pad, footY);
    ctx.textAlign = 'left';
    sinEspaciado(ctx);
    await logo(post.logo && (post.logo.diapositivas || []).includes(idx));
  }

  return { dibujar, asegurarFuentes, TAMANOS, ESTILOS };
}
