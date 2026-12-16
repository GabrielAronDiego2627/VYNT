// VYNT · app conectada a Supabase
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { FORMAS } from './formas.js?v=53';

const SUPABASE_URL = 'https://hwcttyychoedsvvuktqb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_T49Ep-BBFfrHg4FgT_dA4w_8SjQNG24'; // clave pública: los datos los protegen las políticas RLS
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(e => console.warn('Sin modo sin conexión', e));

/* utilidades */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kg = v => (Math.round(v * 10) / 10).toLocaleString('es-ES') + ' kg';
const fmt = n => Math.round(n).toLocaleString('es-ES');
const DAY = 864e5;
const now0 = () => { const d = new Date(); d.setHours(23, 59, 59, 0); return d.getTime(); };
const fdate = t => new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
// 1RM estimado con Epley. Solo es fiable hasta unas 10 repeticiones (Reynolds y col., 2006): una serie más larga cuenta como 10RM.
const e1 = (w, r) => r <= 1 ? w : w * (1 + Math.min(r, 10) / 30);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hms = d => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const ij = v => v.split(':').map(Number);
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
function ok(res) { if (res.error) throw res.error; return res.data; }
async function all(make) { // lee todas las filas aunque pasen de 1000
  let out = [], i = 0;
  for (;;) { const data = ok(await make().range(i, i + 999)); out = out.concat(data); if (data.length < 1000) break; i += 1000; }
  return out;
}
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };

/* datos */
let EX = {}, EXID = {}, R = [], GR = {}, M2G = {}, MUS = [], LOGROS = [], VYNT_PL = [];
let OBTF = {}, OBJ = [], OBJID = {};
const MUSID = {}, MUSN = {}; // músculo: nombre ↔ id
let YO = null, ME = null, U = [], UID = {}, S = [], MINE = [], LOGRA = {}, OBT = new Set(), AM = [], LIKES_DADOS = 0;
const COLORES = ['#5AA9E6', '#FF8A3D', '#9B7BFF', '#6FBF8A', '#F2C230', '#FF9E9E', '#8A9490'];
let catalogoListo = false, ASIG = [], DE_ENT = [];

async function cargarCatalogo() {
  EX = {}; EXID = {};
  const [grupos, musculos, rangos, ejs, trab, exige, logros, plants, incl, objs, progs, dis, asg] = await Promise.all([
    all(() => sb.from('grupo_muscular').select('id_grupo,nombre').order('id_grupo')),
    all(() => sb.from('musculo').select('id_musculo,nombre,id_grupo').order('id_musculo')),
    all(() => sb.from('rango').select('*').order('orden')),
    all(() => sb.from('ejercicio').select('*').order('nombre')),
    all(() => sb.from('trabaja').select('*')),
    all(() => sb.from('exige').select('*').order('id_ejercicio').order('id_rango')),
    all(() => sb.from('logro').select('*').order('id_logro')),
    all(() => sb.from('plantilla').select('id_plantilla,nombre,id_usuario,fecha_creacion,id_objetivo,archivada').order('id_plantilla')),
    all(() => sb.from('incluye').select('*').order('id_plantilla').order('orden')),
    all(() => sb.from('objetivo').select('*').order('id_objetivo')),
    all(() => sb.from('progresa_a').select('*')),
    all(() => sb.from('disena').select('*')), // DISEÑA: quién creó cada ejercicio propio
    all(() => sb.from('asigna').select('*')), // ASIGNA: a qué alumno va cada rutina asignada
  ]);
  const creador = {}; dis.forEach(d => creador[d.id_ejercicio] = d.id_usuario);
  OBJ = objs.map(o => ({ id: o.id_objetivo, n: o.nombre, d: o.descripcion, rmin: o.repeticiones_min, rmax: o.repeticiones_max, pmin: +o.porcentaje_1rm_min, pmax: +o.porcentaje_1rm_max, s: o.series, desc: o.descanso_seg, rpemin: o.rpe_min, rpemax: o.rpe_max, smin: o.series_semanales_min, smax: o.series_semanales_max }));
  OBJID = {}; OBJ.forEach(o => OBJID[o.id] = o);
  const gn = {}; grupos.forEach(g => { gn[g.id_grupo] = g.nombre; GR[g.nombre] = []; });
  const mn = {}; musculos.forEach(m => { mn[m.id_musculo] = m.nombre; MUSID[m.nombre] = m.id_musculo; MUSN[m.id_musculo] = m.nombre; GR[gn[m.id_grupo]].push(m.nombre); M2G[m.nombre] = gn[m.id_grupo]; });
  MUS = Object.keys(M2G);
  R = rangos.map(r => ({ id: r.id_rango, o: r.orden - 1, n: r.nombre, c: r.color, i: r.representacion }));
  const rix = {}; R.forEach((r, i) => rix[r.id] = i);
  ejs.forEach(e => {
    const x = { id: e.id_ejercicio, cr: creador[e.id_ejercicio] || null, n: e.nombre, eq: e.equipamiento || '—', t: e.tipo || 'Compuesto', d: e.descripcion || '', f: e.foto, pl: e.plano_movimiento || '', ar: e.articulaciones || '', fpc: +e.fraccion_peso_corporal || 0, mas: [], menos: [], p: null, s: [], uh: R.map(() => 0), um: R.map(() => 0) };
    EX[x.n] = x; EXID[x.id] = x;
  });
  trab.forEach(t => { const x = EXID[t.id_ejercicio]; if (!x) return; t.principal ? x.p = mn[t.id_musculo] : x.s.push(mn[t.id_musculo]); });
  Object.values(EX).forEach(x => { if (!x.p) x.p = x.s.shift() || MUS[0]; });
  exige.forEach(r => { const x = EXID[r.id_ejercicio]; if (!x) return; const i = rix[r.id_rango]; x.uh[i] = +r.peso_minimo_hombre_kg; x.um[i] = +r.peso_minimo_mujer_kg; });
  progs.forEach(p => { const a = EXID[p.id_ejercicio], b = EXID[p.id_progresion]; if (a && b) { a.mas.push(b.n); b.menos.push(a.n); } });
  LOGROS = logros.map(l => ({ id: l.id_logro, n: l.nombre, d: l.descripcion, i: l.icono }));
  plantillas(plants, incl, asg);
  catalogoListo = true;
}
function plantillas(plants, incl, asg) {
  const by = {}; incl.forEach(i => (by[i.id_plantilla] ||= []).push(i));
  const alu = {}; asg.forEach(a => alu[a.id_plantilla] = a.id_usuario);
  const mk = p => ({ id: p.id_plantilla, n: p.nombre, u: p.id_usuario, al: alu[p.id_plantilla] || null, o: p.id_objetivo, t: Date.parse(p.fecha_creacion), e: (by[p.id_plantilla] || []).filter(i => EXID[i.id_ejercicio]).map(i => ({ n: EXID[i.id_ejercicio].n, s: i.series_objetivo || 3, r: i.repeticiones_objetivo || 10, d: i.descanso_seg ?? 90 })) });
  const ps = plants.filter(p => !p.archivada).map(mk); // las archivadas no salen en ninguna lista (sus sesiones siguen en el historial)
  VYNT_PL = ps.filter(p => p.u !== YO && !p.al && p.e.length);
  MINE = ps.filter(p => p.u === YO && !p.al).sort((a, b) => b.t - a.t);
  ASIG = ps.filter(p => p.u === YO && p.al).sort((a, b) => b.t - a.t); // rutinas que asigno a mis alumnos
  DE_ENT = ps.filter(p => p.al === YO && p.u !== YO && p.e.length).sort((a, b) => b.t - a.t); // rutinas que me asigna mi entrenador
}
async function recargarPlantillas() {
  const [plants, incl] = await Promise.all([
    all(() => sb.from('plantilla').select('id_plantilla,nombre,id_usuario,fecha_creacion,id_objetivo,archivada').order('id_plantilla')),
    all(() => sb.from('incluye').select('*').order('id_plantilla').order('orden'))]);
  const asg = await all(() => sb.from('asigna').select('*'));
  plantillas(plants, incl, asg);
}

const SES_COLS = 'id_sesion,nombre,fecha,hora_inicio,duracion_min,id_usuario,id_plantilla,id_objetivo,tipo';
async function cargarUsuario() {
  let me = (ok(await sb.rpc('mi_perfil')) || [])[0];
  if (!me) { // por si la cuenta se creó antes del disparador
    ok(await sb.from('usuario').insert({ id_usuario: YO, nombre: 'Atleta' }));
    me = (ok(await sb.rpc('mi_perfil')) || [])[0];
  }
  ME = me;
  AM = ok(await sb.from('es_amigo_de').select('*'));
  const relIds = [...new Set(AM.flatMap(a => [a.id_usuario, a.id_amigo]))].filter(id => id !== YO);
  const users = relIds.length ? ok(await sb.from('usuario').select('id_usuario,nombre,genero,mapa_muscular').in('id_usuario', relIds)) : [];
  const amigos = new Set(AM.filter(a => a.estado === 'aceptada').map(a => a.id_usuario === YO ? a.id_amigo : a.id_usuario));
  const nombres = {}; users.forEach(u => nombres[u.id_usuario] = u);
  U = [{ id: YO, n: ME.nombre, g: ME.genero, mapa: ME.mapa_muscular, c: '#3DBB2E' }];
  [...amigos].filter(id => nombres[id]).sort((a, b) => nombres[a].nombre.localeCompare(nombres[b].nombre)).forEach((id, i) => U.push({ id, n: nombres[id].nombre, g: nombres[id].genero, mapa: nombres[id].mapa_muscular, c: COLORES[i % COLORES.length] }));
  UID = {}; U.forEach(u => UID[u.id] = u);
  st.nombres = nombres;
  // sesiones: todas las mías y las de los amigos de las últimas 6 semanas
  const desde = ymd(new Date(Date.now() - 42 * DAY));
  const amIds = U.slice(1).map(u => u.id);
  const [mias, suyas] = await Promise.all([
    all(() => sb.from('sesion').select(SES_COLS).eq('id_usuario', YO).order('id_sesion')),
    amIds.length ? all(() => sb.from('sesion').select(SES_COLS).in('id_usuario', amIds).gte('fecha', desde).order('id_sesion')) : []]);
  const pesos = {}; (ok(await sb.rpc('mis_pesos')) || []).forEach(p => pesos[p.id_sesion] = p.peso_corporal_kg);
  mias.forEach(s => s.peso_corporal_kg = pesos[s.id_sesion] ?? null);
  const ses = [...mias, ...suyas];
  const ids = ses.map(s => s.id_sesion);
  const series = [], likes = [];
  await Promise.all(chunk(ids, 150).map(async c => {
    const [a, b] = await Promise.all([
      all(() => sb.from('serie').select('id_sesion,numero_serie,peso_kg,repeticiones,id_ejercicio,tipo,rpe,id_serie').in('id_sesion', c).order('id_serie')),
      all(() => sb.from('le_gusta').select('id_usuario,id_sesion').in('id_sesion', c))]);
    series.push(...a); likes.push(...b);
  }));
  if (series.some(x => !EXID[x.id_ejercicio])) await cargarCatalogo(); // ejercicios propios de un amigo nuevo
  const bySes = {}; series.sort((a, b) => a.id_serie - b.id_serie).forEach(x => (bySes[x.id_sesion] ||= []).push(x));
  const lk = {}; likes.forEach(l => (lk[l.id_sesion] ||= new Set()).add(l.id_usuario));
  S = ses.map(s => ({
    id: s.id_sesion, u: s.id_usuario, n: s.nombre, pl: s.id_plantilla, obj: s.id_objetivo, tipo: s.tipo || 'Entreno',
    t: new Date(`${s.fecha}T${s.hora_inicio || '12:00:00'}`).getTime(), dur: s.duracion_min || 0, bw: s.peso_corporal_kg != null ? +s.peso_corporal_kg : null,
    series: (bySes[s.id_sesion] || []).filter(x => EXID[x.id_ejercicio]).map(x => ({ id: x.id_serie, ex: EXID[x.id_ejercicio].n, w: +x.peso_kg, r: x.repeticiones, tipo: x.tipo === 'Calentamiento' ? 'C' : 'E', rpe: x.rpe })),
    likes: lk[s.id_sesion] || new Set()
  })).concat(pendientes().map(sesDePend)).sort((a, b) => a.t - b.t);
  // rangos de los amigos (los calcula Supabase con su peso y edad de cada sesión) y mis logros (OBTIENE)
  LOGRA = {};
  if (amIds.length) ok(await sb.from('rango_ejercicio_usuario').select('*').in('id_usuario', amIds)).forEach(l => {
    const x = EXID[l.id_ejercicio]; if (!x) return; (LOGRA[l.id_usuario] ||= {})[x.n] = { v: +l.mejor_peso_kg, aj: +l.mejor_ajustado_kg, o: l.orden - 1, next: +l.kg_para_siguiente || 0 };
  });
  const obt = ok(await sb.from('obtiene').select('id_logro,fecha').eq('id_usuario', YO));
  OBTF = {}; obt.forEach(o => { const l = LOGROS.find(x => x.id === o.id_logro); if (l) OBTF[l.n] = o.fecha; });
  OBT = new Set(Object.keys(OBTF));
  const { count } = await sb.from('le_gusta').select('id_sesion', { count: 'exact', head: true }).eq('id_usuario', YO);
  LIKES_DADOS = count || 0;
  await cargarVinculos();
  await cargarComentarios();
  await cargarPlanes();
}

/* rangos */
// Los mínimos de EXIGE son los de una persona de referencia (hombre 80 kg, mujer 65 kg, 23-40 años).
// Salen de los estándares de toda la comunidad de Strength Level (strengthlevel.com): Amateur…Pro = Beginner…Elite; VYNT = Pro × 1,2.
// Cada marca se pasa a peso equivalente de referencia: escalado alométrico (exponente 0,67) y coeficiente de edad.
// Es el mismo cálculo que hacen las vistas de Supabase.
function umbrales(ex, g) { return g === 'Mujer' ? ex.um : ex.uh; }
function rankOf(ex, g, aj) { const u = umbrales(ex, g); let o = 0; u.forEach((t, i) => { if (aj >= t) o = i; }); return o; }
const pesoRef = g => g === 'Mujer' ? 65 : 80;
const EDADES = [[14, 1.23], [15, 1.18], [16, 1.13], [17, 1.08], [18, 1.06], [19, 1.04], [20, 1.03], [21, 1.02], [22, 1.01], [23, 1], [40, 1], [45, 1.05], [50, 1.13], [55, 1.23], [60, 1.34], [65, 1.47], [70, 1.65], [75, 1.86], [80, 2.13]];
function coefEdad(e) {
  if (e == null || isNaN(e)) return 1; const v = Math.min(80, Math.max(14, e));
  for (let i = 0; i < EDADES.length - 1; i++) { const [a, ca] = EDADES[i], [b, cb] = EDADES[i + 1]; if (v >= a && v < b) return ca + (cb - ca) * (v - a) / (b - a); }
  return EDADES[EDADES.length - 1][1];
}
function edadEn(nac, t) { if (!nac) return null; const n = new Date(nac + 'T12:00:00'), d = new Date(t); let e = d.getFullYear() - n.getFullYear(); if (d.getMonth() < n.getMonth() || (d.getMonth() === n.getMonth() && d.getDate() < n.getDate())) e--; return e; }
const factor = (g, bw, edad) => (bw > 0 ? Math.pow(pesoRef(g) / bw, 0.67) : 1) * coefEdad(edad);
const corporal = ex => ex.eq === 'Peso corporal';
function ajustar(v, ex, g, bw, edad) { const f = factor(g, bw, edad); return Math.max(0, corporal(ex) ? ((bw > 0 ? bw : pesoRef(g)) + v) * f - pesoRef(g) : v * f); }
const factorHoy = () => factor(ME.genero, +ME.peso_corporal_kg || null, edadEn(ME.fecha_nacimiento, Date.now()));
function umbralesMios(ex) { // mínimos de cada rango ya ajustados a mi peso y edad de hoy
  const f = factorHoy(), bw = +ME.peso_corporal_kg || pesoRef(ME.genero);
  return umbrales(ex, ME.genero).map((t, i) => i === 0 ? 0 : Math.max(0, corporal(ex) ? (pesoRef(ME.genero) + t) / f - bw : t / f));
}
// Volumen de una serie: (peso añadido + fracción del peso corporal que se mueve) × repeticiones.
// La fracción solo existe en los ejercicios con el propio cuerpo (flexiones 0,64; dominadas 0,95…).
// El peso corporal es el de la sesión; si no se conoce (o es de otra persona), el de referencia: 80 kg hombre, 65 kg mujer.
function pcSesion(s) { if (s.bw > 0) return s.bw; if (s.u === YO && +ME.peso_corporal_kg > 0) return +ME.peso_corporal_kg; return pesoRef((UID[s.u] || {}).g); }
const cargaSerie = (x, pc) => ((+x.w || 0) + ((EX[x.ex] && EX[x.ex].fpc) || 0) * pc) * (+x.r || 0);
const vol = s => { const pc = pcSesion(s); return s.series.filter(x => x.tipo === 'E').reduce((a, x) => a + cargaSerie(x, pc), 0); };
function marks(uid, before) {
  if (uid !== YO) return LOGRA[uid] || {};
  const m = {};
  S.filter(s => s.u === uid && (!before || s.t < before)).forEach(s => {
    const bw = s.bw ?? (+ME.peso_corporal_kg || null), edad = edadEn(ME.fecha_nacimiento, s.t);
    s.series.forEach(x => {
      if (x.tipo !== 'E' || !EX[x.ex]) return; const v = e1(x.w, x.r), aj = ajustar(v, EX[x.ex], ME.genero, bw, edad);
      const o = m[x.ex] ||= { v: 0, aj: -1, t: s.t };
      if (v > o.v) { o.v = v; o.t = s.t; }
      if (aj > o.aj) o.aj = aj;
    });
  });
  return m;
}
function ranks(uid, before) {
  const u = UID[uid], mk = marks(uid, before); const ex = {}, mus = {}, grp = {};
  Object.entries(mk).forEach(([n, o]) => {
    const e = EX[n]; if (!e) return;
    if (uid !== YO) { ex[n] = { v: o.v, aj: o.aj, o: o.o, next: o.next }; return; }
    const ord = rankOf(e, u.g, o.aj), t = umbrales(e, u.g);
    ex[n] = { v: o.v, aj: o.aj, o: ord, next: ord < R.length - 1 ? Math.max(0, (t[ord + 1] - o.aj) / factorHoy()) : 0 };
  });
  MUS.forEach(m => mus[m] = 0);
  Object.entries(ex).forEach(([n, o]) => { if (EX[n].cr) return; const p = EX[n].p; mus[p] = Math.max(mus[p], o.o); }); // los ejercicios propios no suben el rango del músculo
  Object.entries(GR).forEach(([g, ms]) => { grp[g] = Math.floor(ms.reduce((a, m) => a + mus[m], 0) / ms.length); });
  const gv = Object.values(grp);
  const glob = Math.floor(gv.reduce((a, b) => a + b, 0) / (gv.length || 1));
  return { ex, mus, grp, glob };
}
function weekVol(uid) {
  const v = {}; MUS.forEach(m => v[m] = 0);
  S.filter(s => s.u === uid && s.t > Date.now() - 7 * DAY).forEach(s => s.series.forEach(x => {
    if (x.tipo !== 'E' || !EX[x.ex]) return; const e = EX[x.ex], c = cargaSerie(x, pcSesion(s)); v[e.p] += c; e.s.forEach(m => v[m] += c * .5);
  }));
  return v;
}
// Series efectivas semanales por músculo (conteo fraccional: principal 1, secundario 0,5; Pelland y col. 2024)
const PECHO = ['Pecho', 'Pecho superior', 'Pecho inferior'];
const zona = m => PECHO.includes(m) ? 'Pecho (total)' : m;
function seriesSemana(uid) {
  const v = {}; MUS.forEach(m => v[zona(m)] = 0);
  S.filter(s => s.u === uid && s.t > Date.now() - 7 * DAY).forEach(s => s.series.forEach(x => {
    if (x.tipo !== 'E' || !EX[x.ex]) return; const e = EX[x.ex];
    const ms = new Map(); ms.set(zona(e.p), 1); e.s.forEach(m => { const z = zona(m); if (!ms.has(z)) ms.set(z, 0.5); });
    ms.forEach((f, z) => v[z] += f);
  }));
  return v;
}
function objetivoSemana(uid) { // el objetivo más usado en los últimos 7 días (o hipertrofia)
  const c = {}; S.filter(s => s.u === uid && s.t > Date.now() - 7 * DAY).forEach(s => { const o = objDe(s.obj).id; c[o] = (c[o] || 0) + 1; });
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return objDe(best ? +best[0] : undefined);
}
const EST = { 0: ['#1E2622', 'Sin entrenar'], bajo: ['#B08A1E', 'Por debajo'], ok: ['#3DBB2E', 'En rango'], alto: ['#5AA9E6', 'Por encima'] };
const estado = (n, o) => n <= 0 ? '0' : n < o.smin ? 'bajo' : n > o.smax ? 'alto' : 'ok';
const fmtS = n => (Math.round(n * 2) / 2).toLocaleString('es-ES');
// Equilibrio muscular (agonistas / antagonistas)
const PARES = [
  { n: 'Empuje / tracción', a: 'Empuje', b: 'Tracción', ma: ['Pecho', 'Pecho superior', 'Pecho inferior', 'Deltoides anterior', 'Tríceps'], mb: ['Dorsales', 'Espalda alta', 'Bíceps', 'Deltoides posterior'], consejo: 'Añade remos, jalones o dominadas, y face pull.' },
  { n: 'Cuádriceps / isquios', a: 'Cuádriceps', b: 'Isquiotibiales', ma: ['Cuádriceps'], mb: ['Isquiotibiales'], consejo: 'Añade curl femoral, peso muerto rumano o curl nórdico.' },
  { n: 'Hombro delante / detrás', a: 'Deltoides anterior', b: 'Deltoides posterior', ma: ['Deltoides anterior'], mb: ['Deltoides posterior'], consejo: 'Añade pájaros, face pull o remo alto.' },
  { n: 'Abdomen / lumbar', a: 'Abdomen', b: 'Zona lumbar', ma: ['Abdominales', 'Oblicuos'], mb: ['Zona lumbar'], consejo: 'Añade hiperextensiones, buenos días o superman.' }];
function nivelMusculos(uid, before) { // fuerza relativa: mejor marca ajustada / mínimo del rango máximo de su ejercicio
  const u = UID[uid], mk = marks(uid, before), niv = {};
  Object.entries(mk).forEach(([n, o]) => { const e = EX[n]; if (!e || e.cr || o.aj == null) return; const t = umbrales(e, u.g); const top = t[t.length - 1]; if (!(top > 0)) return; niv[e.p] = Math.max(niv[e.p] || 0, o.aj / top); });
  return niv;
}
function seriesPeriodo(uid, dias, hasta = Date.now()) {
  const v = {}; MUS.forEach(m => v[m] = 0);
  S.filter(s => s.u === uid && s.t > hasta - dias * DAY && s.t <= hasta).forEach(s => s.series.forEach(x => { if (x.tipo !== 'E' || !EX[x.ex]) return; const e = EX[x.ex]; v[e.p] += 1; e.s.forEach(m => v[m] += 0.5); }));
  return v;
}
function equilibrio(uid, hasta) {
  const niv = nivelMusculos(uid, hasta ? hasta + 1 : undefined), ser = seriesPeriodo(uid, 28, hasta || Date.now());
  const media = ms => { const v = ms.map(m => niv[m]).filter(x => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const suma = ms => ms.reduce((a, m) => a + (ser[m] || 0), 0);
  return PARES.map(p => {
    const fa = media(p.ma), fb = media(p.mb), sa = suma(p.ma), sb = suma(p.mb);
    const rf = fa && fb ? fa / fb : null, rv = sa + sb >= 4 && sb > 0 ? sa / sb : sa >= 4 ? 9 : null;
    const fuera = r => r != null && (r > 1.25 || r < 0.8);
    const r = rf ?? rv, debil = r == null ? null : r > 1.25 ? 'b' : r < 0.8 ? 'a' : null;
    return { ...p, rf, rv, sa, sb, debil, estado: r == null ? 'sin' : fuera(rf) || fuera(rv) ? 'des' : 'ok' };
  });
}
function vEquilibrio() {
  const eq = equilibrio(YO), fmtR = r => r == null ? '—' : r >= 9 ? 'solo ' : (Math.round(r * 100) / 100).toLocaleString('es-ES');
  const barra = r => { if (r == null) return ''; const x = Math.max(-1, Math.min(1, Math.log(Math.min(r, 3)) / Math.log(2))); const pos = 50 - x * 45; return `<span class="balanza" aria-hidden="true"><i style="left:${pos}%"></i></span>`; };
  return `<section class="card cut"><div class="row between"><h2 style="margin:0">Equilibrio muscular</h2><button class="ayuda" type="button" data-porque="equilibrio">¿Por qué?</button></div>
  <p class="small mut" style="margin:6px 0 8px">Compara músculos que trabajan en sentidos opuestos. Lo ideal es estar cerca de 1: entre 0,8 y 1,25.</p>
  <div class="list">${eq.map(p => `<div class="item" style="flex-wrap:wrap;align-items:flex-start"><span class="grow"><h3>${esc(p.n)}</h3>
   <span class="small mut">Fuerza relativa: ${p.rf == null ? 'faltan marcas' : fmtR(p.rf)}</span><span class="small mut" style="display:block">Series en 4 semanas: ${Math.round(p.sa)} ${esc(p.a.toLowerCase())} · ${Math.round(p.sb)} ${esc(p.b.toLowerCase())}</span></span>
   <span class="tag ${p.estado === 'ok' ? 'objtag' : ''}" style="${p.estado === 'des' ? 'border-color:#D9AE2B;color:#D9AE2B' : ''}">${p.estado === 'ok' ? 'Equilibrado' : p.estado === 'des' ? 'Desequilibrio' : 'Sin datos'}</span>
   <span style="flex-basis:100%">${barra(p.rf ?? (p.rv != null && p.rv < 9 ? p.rv : null))}<span class="small mut balz"><span>${esc(p.a)}</span><span>${esc(p.b)}</span></span>
   ${p.estado === 'des' && p.debil ? `<span class="small" style="display:block;margin-top:4px">⚠ ${esc(p.debil === 'b' ? p.b : p.a)} va por detrás. ${p.debil === 'b' ? esc(p.consejo) : 'Dale algo más de trabajo a ese lado.'}</span>` : ''}</span></div>`).join('')}</div></section>`;
}
function superoMarca(uid) { // ¿ha superado alguna vez una marca anterior?
  const best = {};
  for (const s of S.filter(x => x.u === uid).sort((a, b) => a.t - b.t)) {
    let sup = false; const nb = {};
    s.series.forEach(x => { if (x.tipo !== 'E') return; const v = e1(x.w, x.r); if (best[x.ex] != null && v > best[x.ex]) sup = true; nb[x.ex] = Math.max(nb[x.ex] || 0, v); });
    if (sup) return true;
    Object.entries(nb).forEach(([k, v]) => best[k] = Math.max(best[k] || 0, v));
  }
  return false;
}
function progresoLogro(n) { // { v, max, txt } para la barra del panel
  const ss = S.filter(s => s.u === YO), r = ranks(YO), tot = ss.reduce((a, s) => a + vol(s), 0);
  const maxMus = Math.max(0, ...Object.values(r.mus));
  const t = v => (v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 });
  const ses = m => ({ v: ss.length, max: m, txt: `${Math.min(ss.length, m)} / ${m} sesiones` });
  const rango = o => ({ v: maxMus, max: o, txt: `Tu mejor músculo: ${R[maxMus].n} · objetivo: ${R[o].n}` });
  switch (n) {
    case 'Primer paso': return ses(1);
    case 'Constancia': return ses(10);
    case 'Disciplina': return ses(50);
    case 'Centenario': return ses(100);
    case 'Primera tonelada': { const b = Math.max(0, ...ss.map(vol)); return { v: b, max: 1000, txt: `Tu mejor sesión: ${fmt(b)} / 1.000 kg` }; }
    case 'Diez toneladas': return { v: tot, max: 1e4, txt: `${t(Math.min(tot, 1e4))} / 10 toneladas` };
    case 'Cien toneladas': return { v: tot, max: 1e5, txt: `${t(Math.min(tot, 1e5))} / 100 toneladas` };
    case 'Nuevo récord': return { v: superoMarca(YO) ? 1 : 0, max: 1, txt: 'Repite un ejercicio y mueve más que tu mejor marca' };
    case 'Sube de rango': return rango(1);
    case 'Atleta completo': { const k = Object.values(r.grp).filter(o => o >= 2).length, g = Object.keys(GR).length; return { v: k, max: g, txt: `${k} / ${g} grupos en Intermedio o más` }; }
    case 'Nivel Pro': return rango(5);
    case 'VYNT': return rango(6);
    case 'Equipo': return { v: U.length - 1, max: 1, txt: `${U.length - 1} / 1 amigos` };
    case 'Animador': return { v: LIKES_DADOS, max: 50, txt: `${Math.min(LIKES_DADOS, 50)} / 50 me gusta dados` };
  }
  return null;
}
function logrosDe(uid) {
  const ss = S.filter(s => s.u === uid), r = ranks(uid), tot = ss.reduce((a, s) => a + vol(s), 0), got = new Set();
  if (ss.length >= 1) got.add('Primer paso'); if (ss.length >= 10) got.add('Constancia'); if (ss.length >= 50) got.add('Disciplina'); if (ss.length >= 100) got.add('Centenario');
  if (ss.some(s => vol(s) >= 1000)) got.add('Primera tonelada'); if (tot >= 1e4) got.add('Diez toneladas'); if (tot >= 1e5) got.add('Cien toneladas');
  if (superoMarca(uid)) got.add('Nuevo récord'); if (Object.values(r.mus).some(o => o >= 1)) got.add('Sube de rango');
  if (Object.values(r.grp).every(o => o >= 2)) got.add('Atleta completo'); if (Object.values(r.mus).some(o => o >= 5)) got.add('Nivel Pro'); if (Object.values(r.mus).some(o => o >= 6)) got.add('VYNT');
  if (U.length > 1) got.add('Equipo'); if (LIKES_DADOS >= 50) got.add('Animador');
  return got;
}
async function guardarLogros() { // guarda en OBTIENE los logros nuevos
  const nuevos = [...logrosDe(YO)].filter(n => !OBT.has(n));
  if (!nuevos.length) return [];
  const rows = nuevos.map(n => LOGROS.find(l => l.n === n)).filter(Boolean).map(l => ({ id_usuario: YO, id_logro: l.id }));
  const { error } = await sb.from('obtiene').upsert(rows, { onConflict: 'id_usuario,id_logro', ignoreDuplicates: true });
  if (!error) nuevos.forEach(n => { OBT.add(n); OBTF[n] = ymd(new Date()); });
  return nuevos;
}

/* cuerpo */
function ultimoEntreno(uid) { // fecha de la última sesión que trabajó cada músculo (principal o secundario)
  const u = {};
  S.filter(s => s.u === uid).forEach(s => s.series.forEach(x => { if (x.tipo !== 'E' || !EX[x.ex]) return; const e = EX[x.ex]; [e.p, ...e.s].forEach(m => { if (!(u[m] >= s.t)) u[m] = s.t; }); }));
  return u;
}
const frio = (u, m) => { if (!u[m]) return ''; const d = (Date.now() - u[m]) / DAY; return d <= 7 ? '' : d <= 10 ? ' frio1' : d <= 14 ? ' frio2' : ' frio3'; }; // se apaga si lleva más de 7 días sin trabajarse
function musculosSesion(s) { const m = new Set(); s.series.forEach(x => { if (x.tipo === 'E' && EX[x.ex]) { m.add(EX[x.ex].p); EX[x.ex].s.forEach(y => m.add(y)); } }); return m; }
function body(fill, o = {}) {
  const F = FORMAS[(o.mapa || (ME && ME.mapa_muscular)) === 'Mujer' ? 'mujer' : 'hombre'];
  const pts = L => L.map(p => p.join(',')).join(' ');
  const espejo = ['', 'transform="translate(200,0) scale(-1,1)"'];
  const pelo = L => L ? espejo.map(t => `<g ${t}><polygon class="pelo" points="${pts(L)}"/></g>`).join('') : '';
  const view = (parts, label, ox, back) => {
    let g = `<g transform="translate(${ox},0)">${back ? '' : pelo(F.pelo_frente)}<polygon class="sil" points="${pts(F.sil)}"/>`;
    espejo.forEach(t => {
      g += `<g ${t}>`;
      parts.forEach(([m, polys]) => polys.forEach(pl => { g += `<polygon class="m${o.sel === m ? ' on' : ''}${o.cls ? o.cls(m) : ''}" data-m="${esc(m)}" points="${pts(pl)}" fill="${fill(m)}" style="--c:${fill(m)}"><title>${esc(m)}</title></polygon>`; }));
      g += '</g>';
    });
    if (back) g += pelo(F.pelo_espalda) + (F.coleta ? `<polygon class="pelo" points="${pts(F.coleta)}"/>` : ''); else g += pelo(F.flequillo);
    return g + `<text class="lbl" x="100" y="364">${label}</text></g>`;
  };
  return `<svg class="body-map${o.tap ? ' tap' : ''}" viewBox="34 0 262 372" role="img" aria-label="${esc(o.label || 'Mapa muscular')}">${view(F.front, 'FRENTE', 0, false)}${view(F.back, 'ESPALDA', 130, true)}</svg>`;
}
/* INSIGNIAS DE RANGO: hexágono tallado en facetas del color del rango, con sus galones */
const mezclaColor = (c, t, f) => { const a = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16)); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * f).toString(16).padStart(2, '0')).join(''); };
const tono = (c, f) => f > 0 ? mezclaColor(c, '#ffffff', f) : mezclaColor(c, '#000000', -f);
const GT = 'stroke="currentColor" stroke-width="2.6" fill="none" stroke-linejoin="miter" stroke-linecap="square"';
const galon = y => `<path d="M5,${y + 4} L12,${y} L19,${y + 4}" ${GT}/>`;
const GALONES = [ // un rombo, 1, 2 y 3 galones, 3 galones con barra, estrella con 2 galones y la V de VYNT
  '<rect x="9" y="9" width="6" height="6" fill="currentColor" transform="rotate(45 12 12)"/>',
  galon(10), galon(7) + galon(12), galon(5) + galon(10) + galon(15),
  `<path d="M5,4 L19,4" ${GT}/>` + galon(8) + galon(13) + galon(17),
  '<polygon points="12,1 13.4,6.6 19,8 13.4,9.4 12,15 10.6,9.4 5,8 10.6,6.6" fill="currentColor"/>' + galon(13) + galon(18),
  `<path d="M5,6 L12,19 L19,6" ${GT.replace('2.6', '3.4')}/>`];
const iconoRango = (o, size = 14) => `<svg class="ico-rango" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${GALONES[Math.max(0, Math.min(6, o))]}</svg>`;
function insignia(o, size = 64, opc = {}) {
  o = Math.max(0, Math.min(R.length - 1, o)); const c = opc.apagada ? '#3A4540' : R[o].c, cx = 50, cy = 52, r = 40, ri = r * 0.46;
  const pt = (rad, k) => [cx + rad * Math.cos((-90 + 60 * k) * Math.PI / 180), cy + rad * Math.sin((-90 + 60 * k) * Math.PI / 180)];
  const P = l => l.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const partes = [];
  if (o >= 3) [-1, 1].forEach(s => partes.push([[[cx + s * 38, cy - 6], [cx + s * 49, cy - 14], [cx + s * 44, cy + 10]], tono(c, -0.35)]));
  if (o >= 5) [-1, 0, 1].forEach(k => { const x = cx + k * 14; partes.push([[[x - 6, cy - 36], [x, cy - 50 - (k ? 0 : 4)], [x + 6, cy - 36]], tono(c, 0.25)]); });
  [0.42, 0.15, -0.25, -0.45, -0.2, 0.25].forEach((f, k) => partes.push([[pt(r, k), pt(r, k + 1), pt(ri, k + 1), pt(ri, k)], tono(c, f)]));
  [0.55, 0.35, 0.1, -0.1, 0.2, 0.45].forEach((f, k) => partes.push([[pt(ri, k), pt(ri, k + 1), [cx, cy]], tono(c, f)]));
  const anim = opc.anim ? (j => { const sx = (j * 37 % 2 ? 1 : -1) * (60 + (j * 53) % 80), sy = (j * 29 % 3 ? -1 : 1) * (60 + (j * 71) % 80); return ` class="faceta" style="--tx:${sx}px;--ty:${sy}px;--r:${(j * 97) % 360 - 180}deg;animation-delay:${j * 40}ms"`; }) : () => '';
  const icon = opc.apagada ? '' : `<g transform="translate(32.6,34.6) scale(1.45)" style="color:#070908"><g${opc.anim ? ` class="galon-in" style="animation-delay:${partes.length * 40 + 300}ms"` : ''}>${GALONES[o]}</g></g>`;
  return `<svg class="insignia" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Rango ${esc(R[o].n)}" style="overflow:visible">${partes.map(([p, col], j) => `<polygon points="${P(p)}" fill="${col}" stroke="#070908" stroke-width="0.8"${anim(j)}/>`).join('')}${icon}</svg>`;
}

const rk = (o, txt) => `<span class="rank" style="background:${R[o].c}">${iconoRango(o, 14)}${esc(txt || R[o].n)}</span>`;
const fotoSrc = (f, k) => `${f}/${k}.jpg`;
function miniMapa(e) { // para los ejercicios sin foto: la vista del cuerpo donde está su músculo principal
  const F = FORMAS[ME && ME.mapa_muscular === 'Mujer' ? 'mujer' : 'hombre'];
  const enFrente = F.front.some(([m]) => m === e.p), parts = enFrente ? F.front : F.back;
  const pts = L => L.map(p => p.join(',')).join(' ');
  let g = `<polygon fill="#2A332E" points="${pts(F.sil)}"/>`;
  ['', 'transform="translate(200,0) scale(-1,1)"'].forEach(t => { g += `<g ${t}>` + parts.map(([m, ps]) => ps.map(pl => `<polygon points="${pts(pl)}" fill="${m === e.p ? 'var(--rojo)' : e.s.includes(m) ? 'var(--rojo2)' : '#3A4540'}"/>`).join('')).join('') + '</g>'; });
  return `<svg viewBox="40 0 120 300" aria-hidden="true">${g}</svg>`;
}
const mini = n => { const e = EX[n]; if (!e) return ''; return `<span class="thumb${e.f ? '' : ' map'}">${e.f ? `<img src="${esc(e.f)}/ilu.jpg" alt="" loading="lazy" decoding="async" width="56" height="56">` : miniMapa(e)}</span>`; };

/* estado y navegación */
const st = { tab: 'inicio', who: null, mus: null, seg: 'vynt', feed: 'act', rankBy: 'vol', prog: null, sheet: null, live: null, rest: null, celeb: null, busy: false, auth: 'in', nombres: {} };
const ICON = {
  inicio: '<svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z"/></svg>',
  entrenar: '<svg viewBox="0 0 24 24"><path d="M2 9v6M5 6v12M19 6v12M22 9v6M5 12h14"/></svg>',
  rangos: '<svg viewBox="0 0 24 24"><path d="M4 20 12 4l8 16-8-5z"/></svg>',
  registro: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  amigos: '<svg viewBox="0 0 24 24"><path d="M3 20l2-6h6l2 6M8 11 5 8l3-5 3 5zM13 20l2-6h6l2 6M18 11l-3-3 3-5 3 5z"/></svg>'
};
const TABS = [['inicio', 'Inicio'], ['entrenar', 'Entrenar'], ['rangos', 'Rangos'], ['registro', 'Registro'], ['amigos', 'Amigos']];
const entrantes = () => AM.filter(a => a.estado === 'pendiente' && a.id_amigo === YO);
function nav() {
  const n = entrantes().length;
  $('tabs').innerHTML = TABS.map(([k, l]) => `<button type="button" data-tab="${k}" ${st.tab === k && !st.sheet && !st.live ? 'aria-current="page"' : ''}>${ICON[k]}<span>${l}${k === 'amigos' && n ? `<span class="badge">${n}</span>` : ''}${k === 'registro' && comNoLeidos().length ? `<span class="badge">${comNoLeidos().length}</span>` : ''}</span></button>`).join('');
}
function go(t) { st.tab = t; st.sheet = null; render(); $('scr').scrollTop = 0; }

/* INICIO */
function vInicio() {
  const r = ranks(YO), sv = seriesSemana(YO);
  const ss = S.filter(s => s.u === YO && s.t > Date.now() - 7 * DAY);
  const oRef = st.objRef ? objDe(st.objRef) : objetivoSemana(YO);
  const zonas = Object.keys(sv);
  const faltan = ss.length ? zonas.filter(z => sv[z] < oRef.smin).sort((a, b) => (oRef.smin - sv[b]) - (oRef.smin - sv[a])) : [];
  const sobran = zonas.filter(z => sv[z] > oRef.smax).sort((a, b) => sv[b] - sv[a]);
  const enRango = zonas.filter(z => sv[z] >= oRef.smin && sv[z] <= oRef.smax).length;
  const mk = marks(YO), prevMk = marks(YO, Date.now() - 14 * DAY);
  const recs = Object.entries(mk).filter(([n, o]) => o.t > Date.now() - 14 * DAY && (!prevMk[n] || o.v > prevMk[n].v)).sort((a, b) => b[1].t - a[1].t).slice(0, 3);
  const total = S.filter(s => s.u === YO).length;
  return `<div class="top"><div><div class="eyebrow">${esc(fdate(Date.now()))}</div><h1>Hola, ${esc(ME.nombre.split(' ')[0])}</h1></div>
   <div class="row">${rk(r.glob, 'Nivel ' + R[r.glob].n)}<button class="av" type="button" data-open="perfil" style="background:var(--lima);border:0" aria-label="Tu perfil">${esc(ME.nombre[0] || 'V')}</button></div></div>
  ${(() => { const nuevas = DE_ENT.filter(p => !S.some(s => s.u === YO && s.pl === p.id)); return nuevas.length ? `<section class="card cut" style="border-left:3px solid var(--lima)"><div class="eyebrow">De ${esc(miEntrenador()?.nombre || 'tu entrenador')}</div><h2 style="margin:2px 0 8px">${nuevas.length === 1 ? 'Tienes una rutina nueva' : `Tienes ${nuevas.length} rutinas nuevas`}</h2><p class="small mut" style="margin:0 0 10px">${esc(nuevas.map(p => p.n).join(' · '))}</p><button class="btn pri full" type="button" data-irent>Ver mis rutinas</button></section>` : ''; })()}
  ${comNoLeidos().length ? `<section class="card cut" style="border-left:3px solid var(--lima)"><div class="eyebrow">${esc(comNoLeidos()[comNoLeidos().length - 1].autor)}</div><h2 style="margin:2px 0 8px">${comNoLeidos().length === 1 ? 'Ha comentado tu sesión' : `${comNoLeidos().length} comentarios nuevos`}</h2><p class="small" style="margin:0 0 10px;white-space:pre-wrap">${esc(comNoLeidos()[comNoLeidos().length - 1].texto.slice(0, 140))}${comNoLeidos()[comNoLeidos().length - 1].texto.length > 140 ? '…' : ''}</p><button class="btn pri full" type="button" data-tab="registro">Leer</button></section>` : ''}
  ${invitacionesEntrenador().map(v => `<section class="card cut" style="border-left:3px solid var(--lima)"><div class="eyebrow">Invitación</div><h2 style="margin:2px 0 8px">${esc(v.nombre)} quiere ser tu entrenador/a</h2><button class="btn pri full" type="button" data-verinvent="${v.id_entrenador}">Ver invitación</button></section>`).join('')}
  ${planActivo() ? vPlanCard(planActivo(), true) : total ? `<button type="button" class="card cut planinv" data-verplan="${YO}"><span class="grow"><b>Planifica hacia una meta</b><span class="small mut">Una marca, un rango o un objetivo general, con fecha y por bloques.</span></span><span class="chev" aria-hidden="true">›</span></button>` : ''}
  ${!total ? `<section class="card cut" style="border-color:var(--verde)"><h2>Bienvenido a VYNT</h2><p class="small mut" style="margin:0 0 10px">Elige una rutina en Entrenar, marca tus series y al terminar verás tu cuerpo pintado y tus primeros rangos. Si ya entrenas, haz el test de fuerza y empieza con tus rangos reales.</p><button class="btn full" type="button" data-onb>Guía de inicio y test de fuerza</button></section>` : ''}
  ${ME.genero && ME.peso_corporal_kg && ME.fecha_nacimiento ? '' : `<button type="button" class="card cut" data-open="perfil" style="display:block;width:100%;text-align:left;border-color:var(--oro);color:inherit;font:inherit"><h2 style="color:var(--oro)">Completa tu perfil</h2><p class="small mut" style="margin:0">Tus rangos se ajustan a tu sexo, tu peso corporal y tu edad. Te falta: ${[!ME.genero && 'género', !ME.peso_corporal_kg && 'peso', !ME.fecha_nacimiento && 'fecha de nacimiento'].filter(Boolean).join(', ')}. Toca aquí para añadirlo.</p></button>`}
  <div class="grid3" style="margin-bottom:12px"><div class="stat"><b>${ss.length}</b><span>sesiones · 7 días</span></div><div class="stat"><b>${(ss.reduce((a, s) => a + vol(s), 0) / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}<small style="font-size:15px"> t</small></b><span>movidas · 7 días</span></div><div class="stat"><b>${recs.length}</b><span>récords · 14 días</span></div></div>
  <section class="card cut"><div class="row between"><h2>Tu semana</h2><span class="eyebrow">Series efectivas · 7 días</span></div>
  <p class="small mut" style="margin:-2px 0 6px">Referencia: <b style="color:var(--ink)">${esc(oRef.n)}</b>, ${oRef.smin}–${oRef.smax} series por músculo y semana.</p>
  ${chipsObj(oRef.id, 'objref')}
  ${body(m => EST[estado(sv[zona(m)], oRef)][0], { tap: true, label: 'Series semanales por músculo frente a la referencia', sel: st.musSem })}
  <div class="legend" style="margin-top:6px">${Object.values(EST).map(([c, t]) => `<span><i class="sq" style="background:${c}"></i>${t}</span>`).join('')}</div>
  ${st.musSem ? (() => { const z = zona(st.musSem), n = sv[z], e = estado(n, oRef); return `<div class="sugbox ${e === 'ok' ? 'sube' : e === 'bajo' ? 'baja' : ''}" style="margin-top:10px"><p><b>${esc(z)}</b>: ${fmtS(n)} series esta semana · referencia ${oRef.smin}–${oRef.smax}. ${e === '0' ? 'Aún no lo has entrenado esta semana.' : e === 'bajo' ? `Te faltan <b>${fmtS(oRef.smin - n)}</b> para el mínimo.` : e === 'alto' ? 'Estás por encima: más series ya no suman tanto y aumentan la fatiga.' : 'Estás en rango. ¡Bien!'}</p></div>`; })() : ''}
  ${ss.length ? `<p class="small" style="margin:10px 0 4px"><b style="color:var(--lima)">${enRango}</b> <span class="mut">de ${zonas.length} músculos en rango.</span></p>` : '<p class="small mut" style="margin:10px 0 0">Cuando entrenes esta semana verás aquí qué músculos van cortos de volumen.</p>'}
  ${faltan.length ? `<p class="small" style="margin:6px 0 0"><b style="color:#D9AE2B">Te faltan:</b> <span class="mut">${faltan.slice(0, 6).map(z => `${esc(z)} (${fmtS(oRef.smin - sv[z])})`).join(', ')}${faltan.length > 6 ? ` y ${faltan.length - 6} más` : ''}</span></p>` : ''}
  ${sobran.length ? `<p class="small" style="margin:6px 0 0"><b style="color:#5AA9E6">Por encima:</b> <span class="mut">${sobran.map(z => `${esc(z)} (${fmtS(sv[z])})`).join(', ')}</span></p>` : ''}
  <button class="ayuda" type="button" data-porque="volumen" style="margin-top:8px">¿De dónde salen estas referencias?</button></section>
  <button class="btn pri full" type="button" data-go="entrenar" style="margin-bottom:12px">${st.live ? 'Volver a la sesión' : 'Empezar entrenamiento'}</button>
  <section class="card"><h2>Últimos récords</h2>${recs.length ? `<div class="list">${recs.map(([n, o]) => { const x = r.ex[n]; return `<button class="item" type="button" data-ex="${esc(n)}">${mini(n)}<span class="grow"><h3>${esc(n)}</h3><span class="small mut">${esc(fdate(o.t))} · 1RM estimado ${kg(o.v)}</span></span>${rk(x.o)}</button>`; }).join('')}</div>` : '<div class="empty">Aún no hay récords recientes.</div>'}</section>
  <section class="card"><div class="row between"><h2>Logros</h2><span class="eyebrow">${OBT.size}/${LOGROS.length}</span></div><div class="grid3">${LOGROS.map(l => `<button type="button" class="logro${OBT.has(l.n) ? '' : ' off'}" data-logro="${esc(l.n)}" aria-label="${esc(l.n)}: ${OBT.has(l.n) ? 'conseguido' : 'pendiente'}. Ver cómo se consigue"><span class="ic" aria-hidden="true">${l.i}</span><b>${esc(l.n)}</b></button>`).join('')}</div></section>`;
}

/* RANGOS */
function vRangos() {
  if (!UID[st.who]) st.who = YO;
  const u = UID[st.who], r = ranks(u.id);
  const sel = st.mus;
  const list = Object.entries(r.ex).filter(([n]) => !sel || EX[n].p === sel).sort((a, b) => b[1].o - a[1].o || b[1].v - a[1].v);
  const top = R.length - 1;
  return `<div class="top"><div><div class="eyebrow">Mapa de rangos</div><h1>${u.id === YO ? 'Tus rangos' : esc(u.n)}</h1></div>${rk(r.glob, 'Nivel ' + R[r.glob].n)}</div>
  ${U.length > 1 ? `<div class="chips" role="group" aria-label="Ver los rangos de">${U.map(x => `<button class="chip" type="button" data-who="${x.id}" aria-pressed="${st.who === x.id}">${x.id === YO ? 'Tú' : esc(x.n)}</button>`).join('')}</div>` : ''}
  <section class="card cut">${(() => { const ul = ultimoEntreno(u.id); return body(m => R[r.mus[m]].c, { tap: true, sel, mapa: u.mapa, label: 'Rangos por músculo', cls: m => frio(ul, m) }); })()}
  <div class="legend" style="margin-top:6px">${R.map(x => `<span><i class="sq" style="background:${x.c}"></i>${esc(x.n)}</span>`).join('')}</div>${(() => { const ul = ultimoEntreno(u.id); return MUS.some(m => frio(ul, m)) ? `<p class="small mut" style="margin:6px 0 0">Los músculos que se ven apagados llevan más de 7 días sin trabajarse.</p>` : ''; })()}</section>
  <div class="grid2" style="margin-bottom:12px">${Object.keys(GR).map(g => `<div class="stat" style="border-left-color:${R[r.grp[g]].c};display:flex;align-items:center;gap:10px">${insignia(r.grp[g], 40)}<span style="display:block"><span>${esc(g)}</span><b style="font-size:19px;display:block">${esc(R[r.grp[g]].n)}</b></span></div>`).join('')}</div>
  ${(() => { const max = Math.max(0, ...Object.values(r.mus)); return `<section class="card cut"><div class="row between"><h2 style="margin:0">Insignias</h2><span class="eyebrow">${max + 1}/${R.length}</span></div><div class="vitrina">${R.map((x, o) => `<div class="vit${o <= max ? '' : ' off'}">${insignia(o, 52, { apagada: o > max })}<span style="color:${o <= max ? x.c : 'var(--mut)'}">${esc(x.n)}</span></div>`).join('')}</div><p class="small mut" style="margin:8px 0 0">Tu mejor rango en un músculo desbloquea su insignia. <button class="ayuda" type="button" data-porque="rangos">¿Cómo se calculan los rangos?</button></p></section>`; })()}
  ${u.id === YO ? vEquilibrio() : ''}
  <section class="card">${sel ? `<div class="row between" style="margin-bottom:6px"><div><div class="eyebrow">${esc(M2G[sel])}</div><h2 style="margin:0">${esc(sel)}</h2></div>${rk(r.mus[sel])}</div><button class="btn sm ghost" type="button" data-mus="" style="margin-bottom:8px">Ver todos los ejercicios</button>` : `<h2>${u.id === YO ? 'Tus ejercicios' : 'Sus ejercicios'}</h2><p class="small mut" style="margin:-4px 0 8px">Toca un músculo del mapa para filtrar.</p>`}
  ${list.length ? `<div class="list">${list.map(([n, o]) => {
    const t = umbrales(EX[n], u.g); const pct = o.o >= top ? 100 : Math.round((o.aj - t[o.o]) / ((t[o.o + 1] - t[o.o]) || 1) * 100);
    return `<button class="item" type="button" data-ex="${esc(n)}" style="flex-wrap:wrap">${mini(n)}<span class="grow"><h3>${esc(n)}</h3><span class="small mut">1RM estimado ${kg(o.v)}</span></span>${rk(o.o)}
   <span style="flex-basis:100%"><span class="bar"><i style="width:${Math.max(4, pct)}%;background:${R[Math.min(top, o.o + 1)].c}"></i></span><span class="small mut">${o.o >= top ? 'Rango máximo alcanzado' : `${u.id === YO ? 'Te faltan' : 'Le faltan'} <b style="color:var(--ink)">${kg(o.next)}</b> para ${esc(R[o.o + 1].n)}`}</span></span></button>`;
  }).join('')}</div>` : (sel ? vacio('marcas', 'Sin marcas en este músculo', 'Haz un ejercicio que lo trabaje y aparecerá aquí.') : vacio('marcas', 'Todavía no hay marcas', 'Termina una sesión para empezar a subir de rango.'))}</section>`;
}

/* OBJETIVOS DE ENTRENAMIENTO (ACSM 2009, NSCA) */
const objDe = id => OBJID[id] || (YO && OBJID[lsGet('vynt_obj_' + YO)]) || OBJ.find(o => o.n === 'Hipertrofia') || OBJ[0];
const repsObj = o => Math.round((o.rmin + o.rmax) / 2);
const r25 = v => Math.round(v / 2.5) * 2.5;
const rir = rpe => 10 - rpe;
/* TEST DE RM: el último test de cada ejercicio es la referencia de sus pesos */
const esTest = s => s.tipo === 'Test';
function rmTest(n) { // { v: RM en kg, t: fecha del test } del último test con ese ejercicio
  for (let k = S.length - 1; k >= 0; k--) {
    const s = S[k]; if (s.u !== YO || !esTest(s)) continue;
    const xs = s.series.filter(x => x.ex === n && x.tipo === 'E'); if (xs.length) return { v: Math.max(...xs.map(x => e1(x.w, x.r))), t: s.t };
  }
  return null;
}
const rirObj = o => Math.max(0, 10 - ((+o.rpemin || 8) + (+o.rpemax || 8)) / 2);
const esPotencia = o => /potencia/i.test(o.n);
// Peso de una serie desde el RM: Epley al revés con las repeticiones que se hacen + las que quedan en reserva (RPE del objetivo),
// dentro del rango de % del objetivo. En potencia (velocidad, no cercanía al fallo) se usa el centro del rango.
function pesoDesdeRM(n, rm, r, o) {
  const rir = rirObj(o);
  let pct = esPotencia(o) ? (o.pmin + o.pmax) / 2 : 100 / (1 + (r + rir) / 30);
  pct = Math.min(o.pmax, Math.max(o.pmin, pct));
  const paso = pasoPeso(n);
  const w = Math.max(0, Math.round(rm * pct / 100 / paso) * paso);
  return { w, pct: rm > 0 ? Math.round(w / rm * 100) : Math.round(pct), rir }; // % real del peso ya redondeado
}
function sugerido(n, o) { // peso propuesto a partir de tu 1RM (del test si lo hay; si no, estimado) y el % del objetivo
  const e = EX[n]; if (!e || corporal(e)) return null;
  const rt = rmTest(n); if (rt) { const p = pesoDesdeRM(n, rt.v, repsObj(o), o); return { w: p.w, pct: p.pct, test: true }; }
  const m = marks(YO)[n]; if (!m || !m.v) return null;
  const pct = (o.pmin + o.pmax) / 2; return { w: Math.max(0, r25(m.v * pct / 100)), pct: Math.round(pct) };
}
const paramsObj = o => `<div class="grid3 params"><div class="stat"><b>${o.rmin}–${o.rmax}</b><span>repeticiones</span></div><div class="stat"><b>${o.pmin}–${o.pmax}<small> %</small></b><span>de tu 1RM</span></div><div class="stat"><b>${o.s}</b><span>series</span></div><div class="stat"><b>${o.desc >= 120 ? (o.desc / 60).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + '<small> min</small>' : o.desc + '<small> s</small>'}</b><span>descanso</span></div><div class="stat"><b>${o.rpemin}–${o.rpemax}</b><span>RPE · RIR ${rir(o.rpemax)}–${rir(o.rpemin)}</span></div>${o.smin ? `<div class="stat"><b>${o.smin}–${o.smax}</b><span>series/semana por músculo</span></div>` : ''}</div>`;
const chipsObj = (sel, attr) => `<div class="chips" role="group" aria-label="Objetivo">${OBJ.map(o => `<button class="chip" type="button" data-${attr}="${o.id}" aria-pressed="${o.id === sel}">${esc(o.n)}</button>`).join('')}</div>`;
function vObjetivos() {
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 4px">Objetivos</h1>
  <p class="small mut" style="margin:0 0 14px">Cómo enfocar el entrenamiento según lo que buscas. Valores de las recomendaciones del ACSM (2009) y la NSCA para personas con algo de experiencia.</p>
  ${OBJ.map(o => `<section class="card cut"><h2>${esc(o.n)}</h2>${paramsObj(o)}<p class="small" style="margin:10px 0 0;line-height:1.5">${esc(o.d)}</p></section>`).join('')}
  <button class="btn full" type="button" data-ayuda="rpe">¿Qué es el RPE y el RIR?</button>`;
}
function vPanel() {
  const p = st.panel;
  if (p.tipo === 'likes') { // quién ha dado «me gusta» a una sesión mía
    const s = S.find(x => x.id === p.id), ids = s ? [...s.likes] : [], n = ids.length;
    const gente = ids.map(id => UID[id] ? { n: id === YO ? 'Tú' : UID[id].n, c: UID[id].c, id } : { n: 'Alguien que ya no es tu amigo', c: 'var(--s3)', id: null })
      .sort((a, b) => (a.id === YO) - (b.id === YO) || a.n.localeCompare(b.n, 'es'));
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">${s ? esc(s.n) + ' · ' + esc(fdate(s.t)) : 'Sesión'}</div><h2 id="pt" style="margin:2px 0 10px">${n ? `Le gusta a ${n} ${n === 1 ? 'persona' : 'personas'}` : 'Aún no tiene «me gusta»'}</h2>
   <div class="list">${gente.map(g => `${g.id && g.id !== YO ? `<button class="item" type="button" data-map="${g.id}">` : '<div class="item">'}<span class="av" style="background:${g.c}">${esc(g.n[0])}</span><span class="grow"><h3>${esc(g.n)}</h3></span><span aria-hidden="true" style="color:var(--lima);font-weight:700">▲</span>${g.id && g.id !== YO ? '<span class="chev" aria-hidden="true">›</span></button>' : '</div>'}`).join('')}</div>
   <button class="btn full" type="button" data-cerrarpanel style="margin-top:12px">Cerrar</button></div>`;
  }
  if (p.tipo === 'rpe') return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <h2 id="pt">RPE y RIR</h2><p class="small" style="margin:0 0 10px;line-height:1.5">El <b>RPE</b> (esfuerzo percibido) puntúa del 1 al 10 lo dura que ha sido una serie. En fuerza se lee con el <b>RIR</b>: las repeticiones que te quedaban en reserva antes del fallo.</p>
   <div class="list rpetabla">${[[10, '0', 'No podías hacer ni una más'], [9, '1', 'Te quedaba 1 repetición'], [8, '2', 'Te quedaban 2'], [7, '3', 'Te quedaban 3, la barra aún va rápida'], [6, '4 o más', 'Esfuerzo moderado, técnica cómoda']].map(([a, b, c]) => `<div class="item"><b class="rpev">${a}</b><span class="grow"><h3>RIR ${b}</h3><span class="small mut">${c}</span></span></div>`).join('')}</div>
   <p class="small mut" style="margin:10px 0 14px">Cada objetivo marca un RPE: entrenar cerca del fallo (RPE 8–9) da más estímulo pero también más fatiga. Escala de RIR de Zourdos y colaboradores (2016).</p>
   <button class="btn full" type="button" data-cerrarpanel>Cerrar</button></div>`;
  if (p.tipo === 'borrar') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow" style="color:var(--rojo)">No se puede deshacer</div><h2 id="pt" style="margin:2px 0 10px">Borrar mi cuenta</h2>
   <p class="small" style="line-height:1.5;margin:0 0 10px">Se borrarán para siempre tu cuenta, tu perfil, tus sesiones y series, tus plantillas, tus planes, tus marcas y rangos, tus logros, tus amistades y tus me gusta. Si quieres conservarlos, descarga antes tus datos.</p>
   <label class="fld"><span class="eyebrow">Escribe BORRAR para confirmar</span><input class="txt" id="confborrar" autocomplete="off"></label>
   <p class="msg e" id="bmsg"></p>
   <button class="btn pri full" type="button" data-confirmaborrar style="background:var(--rojo);border-color:var(--rojo);margin-bottom:8px">Borrar mi cuenta para siempre</button>
   <button class="btn full" type="button" data-cerrarpanel>Cancelar</button></div>`;
  }
  if (p.tipo === 'invent') return panelInvitacion(p);
  if (p.tipo === 'comentar') return panelComentar(p);
  if (p.tipo === 'terminar' || p.tipo === 'dejarentrenar') {
    const v = VIN.find(x => (x.id_entrenador === YO && x.id_alumno === p.id) || (x.id_alumno === YO && x.id_entrenador === p.id));
    const t = p.tipo === 'dejarentrenar' ? 'Dejar de ser entrenador/a' : !v ? 'Terminar' : v.id_entrenador === YO ? (v.estado === 'pendiente' ? `Cancelar la invitación a ${v.nombre}` : `Dejar de entrenar a ${v.nombre}`) : `Dejar de entrenar con ${v.nombre}`;
    const d = p.tipo === 'dejarentrenar' ? `Se romperá el vínculo con tus ${misAlumnos().length + invitacionesEnviadas().length} alumnos e invitaciones. Ellos no perderán nada de lo suyo.` : 'Dejaréis de estar vinculados. No se borra ninguna sesión: cada uno conserva sus datos.';
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <h2 id="pt" style="margin:2px 0 10px">${esc(t)}</h2><p class="small" style="line-height:1.5;margin:0 0 14px">${esc(d)}</p>
   <button class="btn pri full" type="button" data-confirmaterminar style="background:var(--rojo);border-color:var(--rojo);margin-bottom:8px">Confirmar</button>
   <button class="btn full" type="button" data-cerrarpanel>Cancelar</button></div>`;
  }
  if (p.tipo === 'borrarej') {
    const e = EXID[p.id];
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow" style="color:var(--rojo)">No se puede deshacer</div><h2 id="pt" style="margin:2px 0 10px">Borrar ${esc(e ? e.n : 'el ejercicio')}</h2>
   <p class="small" style="line-height:1.5;margin:0 0 14px">Se quitará también de tus plantillas. Solo se pueden borrar los ejercicios que no has usado en ninguna sesión.</p>
   <button class="btn pri full" type="button" data-confirmaborrarej style="background:var(--rojo);border-color:var(--rojo);margin-bottom:8px">Borrar ejercicio</button>
   <button class="btn full" type="button" data-cerrarpanel>Cancelar</button></div>`;
  }
  if (p.tipo === 'consentimiento') {
    return `<div class="velo"></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja">
   <div class="eyebrow">Antes de seguir</div><h2 id="pt" style="margin:2px 0 10px">Tu privacidad</h2>
   <p class="small" style="line-height:1.5;margin:0 0 10px">VYNT guarda tu peso corporal y tu fecha de nacimiento, que son datos de salud, para ajustar tus rangos. Por ley necesitamos tu consentimiento explícito. Puedes retirarlo cuando quieras borrando tu cuenta.</p>
   <a href="privacidad" target="_blank" rel="noopener" class="small" style="color:var(--lima);display:block;margin-bottom:12px">Leer la política de privacidad</a>
   <button class="btn pri full" type="button" data-aceptoconsent style="margin-bottom:8px">Acepto</button>
   <button class="btn full" type="button" data-noconsent>No acepto (cerrar sesión)</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'planos') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">Biomecánica</div><h2 id="pt" style="margin:2px 0 12px">Cómo leer la ficha técnica</h2>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Los movimientos se describen desde la <b>posición anatómica</b> (de pie, brazos a los lados y palmas hacia delante) y con tres <b>planos</b>:</p>
   <ul class="small" style="line-height:1.55;margin:0 0 10px;padding-left:18px"><li><b>Sagital</b>: divide el cuerpo en izquierda y derecha. Movimientos hacia delante y atrás: flexión y extensión (sentadilla, curl, remo).</li>
   <li><b>Frontal</b>: divide el cuerpo en delante y detrás. Movimientos hacia los lados: abducción y aducción (elevaciones laterales, dominadas abiertas).</li>
   <li><b>Transversal</b>: divide el cuerpo en arriba y abajo. Rotaciones y movimientos horizontales: aducción horizontal en el press banca, rotación del tronco.</li></ul>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>Articulaciones y acción</b> indica qué articulaciones se mueven y cómo. Así se entiende por qué trabajan unos músculos y no otros: por ejemplo, el press banca extiende el codo (tríceps) y aduce el hombro en horizontal (pectoral).</p>
   <p class="small" style="line-height:1.55;margin:0 0 14px"><b>Regresiones y progresiones</b> son el mismo patrón de movimiento más fácil o más difícil (menos estabilidad, más carga o más rango). Sirven para adaptar el ejercicio a tu nivel y avanzar paso a paso: es el principio de progresión aplicado a la técnica.</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'equilibrio') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">Equilibrio muscular</h2>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Cada articulación se mueve gracias a pares de músculos que tiran en sentidos opuestos (agonista y antagonista). Si uno es mucho más fuerte que el otro, la articulación queda descompensada y aumenta el riesgo de lesión.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">En un estudio prospectivo con 462 futbolistas profesionales, <b>Croisier y col. (2008)</b> vieron que los jugadores con desequilibrios de fuerza sin corregir tenían un riesgo de lesión de isquiotibiales <b>4,7 veces mayor</b>, y que corregir esos desequilibrios reducía la incidencia de lesiones.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">En el hombro, un desequilibrio entre la musculatura anterior (empuje) y la posterior (tracción) se asocia a un mayor riesgo de lesión. Además, en adultos que entrenan por ocio es habitual que el empuje domine: en un estudio con flexiones y dominadas modificadas, la relación empuje/tracción fue de 1,57 en hombres y 2,72 en mujeres (Negrete y col., 2013).</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Cómo lo calcula VYNT: la <b>fuerza relativa</b> compara tu mejor marca (ajustada a tu peso y edad) con el estándar de cada ejercicio, así que un 1 significa que ambos lados están al mismo nivel. Si aún no hay marcas en los dos lados, se usan las <b>series de las últimas 4 semanas</b>. Se marca desequilibrio fuera de 0,8–1,25, un margen orientativo.</p>
   <p class="small mut" style="margin:0 0 14px">Fuentes: Croisier y col. (2008), Am J Sports Med 36(8):1469-75 · Negrete y col. (2013), Int J Sports Phys Ther 8(2):138-44.</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'rangos') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">Cómo se calculan los rangos</h2>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>1. Tu 1RM estimado.</b> De cada serie efectiva se estima el peso que podrías levantar una vez con la fórmula de <b>Epley</b>: peso × (1 + repeticiones / 30). Como solo es fiable hasta unas <b>10 repeticiones</b> (Reynolds y col., 2006), una serie más larga cuenta como si fuera de 10: sabes que puedes hacer al menos 10 con ese peso.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>2. Ajustado a ti.</b> Cada rango tiene un peso mínimo para hombre y otro para mujer, y se toma como el de una persona de referencia (80 kg o 65 kg, de 23 a 40 años). Salen de los <b>estándares de fuerza de Strength Level</b>, calculados con millones de levantamientos de sus usuarios: Amateur, Intermedio, Avanzado, Atleta y Pro son sus niveles Beginner, Novice, Intermediate, Advanced y Elite (más fuerte que el 5, 20, 50, 80 y 95 % de quienes registran ese ejercicio), y VYNT es un nivel más, Pro × 1,2. Press banca, sentadilla y peso muerto los usan tal cual; el resto de ejercicios, escalados según su dificultad. Son los de toda su comunidad, pero en el nivel medio casi coinciden con los de un hombre de 80 kg (96 frente a 98 kg en press banca), y por eso se toman como los de esa persona. Tu marca se pasa a esa persona: por el peso corporal con <b>escalado alométrico</b> (peso de referencia / tu peso)<sup>0,67</sup>, porque la fuerza crece más despacio que la masa (Jaric, 2002), y por la edad con coeficientes del tipo de los que usa el powerlifting para júnior y máster (Foster y McCulloch).</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>3. Del ejercicio al músculo.</b> El rango de un músculo es el mejor de los ejercicios en los que es el principal. El de un grupo muscular es la media de sus músculos, y tu nivel general, la media de los grupos.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>Y los kilos movidos.</b> El volumen de una sesión suma (peso + parte de tu peso corporal que mueves) × repeticiones. En los ejercicios con el propio cuerpo esa parte sale de estudios: un 64 % en las flexiones (Ebben y col., 2011) o un 95 % en dominadas y fondos (masa de los segmentos que se mueven; de Leva, 1996).</p>
   <p class="small mut" style="margin:0 0 14px">Fuentes: Strength Level, estándares de fuerza de la comunidad (strengthlevel.com, consultado en diciembre de 2026) · Epley (1985) · Reynolds, Gordon y Robergs (2006), J Strength Cond Res 20(3):584-92 · Jaric (2002), Sports Med 32(10):615-31 · Ebben y col. (2011), J Strength Cond Res 25(10):2891-4 · de Leva (1996), J Biomech 29(9):1223-30.</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'volumen') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">Volumen semanal</h2>
   <p class="small" style="line-height:1.55;margin:0 0 10px">El volumen se mide en <b>series efectivas por músculo y semana</b> (sin contar el calentamiento). Para hipertrofia hay una relación <b>dosis-respuesta</b>: el metaanálisis de <b>Schoenfeld, Ogborn y Krieger (2017)</b> encontró más crecimiento con más series semanales, con mejores resultados a partir de unas 10 por músculo.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">La revisión sistemática de <b>Baz-Valle y col. (2022)</b> propone <b>12–20 series semanales por músculo</b> como recomendación estándar para hipertrofia en personas entrenadas: es la referencia de VYNT para ese objetivo.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Los metaanálisis de <b>Pelland y col. (2024)</b> muestran que el beneficio crece pero con <b>rendimientos decrecientes</b>, mucho más marcados en fuerza que en hipertrofia. Por eso las referencias de fuerza y potencia son más bajas: allí pesa más la intensidad que el número de series. Para salud se sigue al ACSM: 2–4 series por grupo muscular, 2–3 días por semana (4–12 series). En resistencia muscular la referencia es orientativa, porque hay menos estudios.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">VYNT usa el <b>conteo fraccional</b> de Pelland: cada serie cuenta 1 para el músculo principal y 0,5 para los secundarios. Los tres músculos del pecho se suman como uno solo.</p>
   <p class="small mut" style="margin:0 0 14px">Fuentes: Schoenfeld, Ogborn y Krieger (2017), J Sports Sci 35(11):1073-82 · Baz-Valle y col. (2022), J Hum Kinet 81:199-210 · Pelland y col. (2024), SportRxiv · ACSM (2009).</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'rm') {
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">El test de RM</h2>
   <p class="small" style="line-height:1.55;margin:0 0 10px">El <b>1RM</b> es el máximo peso que puedes levantar una vez con buena técnica. Es la referencia con la que se prescriben las cargas: cada objetivo trabaja en un rango de % del 1RM.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>1RM directo.</b> Sigue la estructura del protocolo de la <b>NSCA</b>: calentamiento progresivo con menos repeticiones a medida que sube el peso, intentos de una repetición con 3–5 minutos de descanso y el máximo encontrado en 3–5 intentos, antes de que la fatiga falsee el resultado. VYNT empieza en el 95 % de tu máximo estimado y ajusta un 2,5 % en cada intento.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>RM estimado.</b> Una serie de 3–10 repeticiones cerca del fallo y la fórmula de Epley. La NSCA lo recomienda para principiantes, por seguridad, y es fiable hasta unas 10 repeticiones.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px"><b>El peso de cada serie</b> sale de dar la vuelta a Epley: peso = RM ÷ (1 + (repeticiones + repeticiones en reserva) / 30). Las repeticiones en reserva salen del RPE de tu objetivo (escala RIR) y el resultado se mantiene dentro del rango de % del objetivo. En potencia se usa el centro del rango, porque ahí manda la velocidad, no la cercanía al fallo.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Un test más reciente que tu última sesión de ese ejercicio marca el peso; después, la doble progresión sigue a partir de ahí. Conviene repetirlo cada 6–8 semanas.</p>
   <p class="small mut" style="margin:0 0 14px">Fuentes: Haff y Triplett (2016). Essentials of Strength Training and Conditioning, 4.ª ed. NSCA. · Reynolds, Gordon y Robergs (2006). J Strength Cond Res, 20(3), 584-592. · Zourdos y col. (2016). J Strength Cond Res, 30(1), 267-275. · ACSM (2009). Med Sci Sports Exerc, 41(3), 687-708.</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque' && p.que === 'plan') return panelPlanPorque();
  if (p.tipo === 'porque' && (p.que === 'test' || p.que === 'frecuencia')) {
    const t = p.que === 'test';
    const cuerpo = t ? `<p class="small" style="line-height:1.55;margin:0 0 10px">Buscar tu máximo real (1RM) exige técnica muy consolidada, un calentamiento largo y alguien que te asista. Por eso la <b>NSCA</b> recomienda, en personas sin experiencia, <b>estimarlo a partir de una serie submáxima</b>.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">VYNT usa la fórmula de <b>Epley</b> (1RM = peso × (1 + repeticiones / 30)), la misma que en el resto de la app. Las ecuaciones de estimación son fiables hasta unas <b>10 repeticiones</b>; con más, el error crece mucho (Reynolds, Gordon y Robergs, 2006). Por eso el test solo admite series de 1 a 10.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">En las dominadas cuenta el lastre: si las haces sin peso, pon 0 kg.</p>`
      : `<p class="small" style="line-height:1.55;margin:0 0 10px">El posicionamiento del <b>ACSM (2009)</b> sobre la progresión en el entrenamiento de fuerza recomienda:</p>
   <ul class="small" style="line-height:1.55;margin:0 0 10px;padding-left:18px"><li><b>Principiantes</b>: 2–3 días por semana trabajando todo el cuerpo en cada sesión.</li><li><b>Intermedios</b>: 3 días de cuerpo completo o 4 días separando torso y pierna.</li><li><b>Avanzados</b>: 4–6 días con rutinas divididas por grupos musculares.</li></ul>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Al dividir la rutina, cada músculo recibe más series por sesión y tiene más días para recuperarse, que es lo que necesita una persona entrenada para seguir progresando.</p>`;
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">${t ? 'Estimar el 1RM' : 'Cuántos días entrenar'}</h2>${cuerpo}
   <p class="small mut" style="margin:0 0 14px">Fuente: ${t ? 'Haff y Triplett (2016). Essentials of Strength Training and Conditioning, 4.ª ed. NSCA. · Reynolds, Gordon y Robergs (2006). J Strength Cond Res, 20(3), 584-592. · Epley (1985).' : 'ACSM (2009). Progression models in resistance training for healthy adults. Med Sci Sports Exerc, 41(3), 687-708.'}</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'porque') {
    const prog = p.que === 'progresion';
    const cuerpo = prog ? `<p class="small" style="line-height:1.55;margin:0 0 10px">El músculo solo sigue adaptándose si el estímulo aumenta poco a poco: es el <b>principio de sobrecarga progresiva</b>. Si siempre levantas lo mismo, el cuerpo se acostumbra y el progreso se estanca.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">El <b>American College of Sports Medicine</b> (posicionamiento de 2009) recomienda subir la carga entre un <b>2 y un 10 %</b> cuando eres capaz de hacer 1 o 2 repeticiones más de las que buscas.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">VYNT usa la <b>doble progresión</b>: primero sumas repeticiones con el mismo peso y, cuando llegas al tope del rango de tu objetivo sin pasarte del RPE, sube el peso (+2,5 % en general y +5 % en ejercicios compuestos de pierna, que admiten saltos mayores). Si no llegas al mínimo con un esfuerzo máximo, te propone bajar un 5 % para consolidar la técnica.</p>`
      : `<p class="small" style="line-height:1.55;margin:0 0 10px">Una revisión sistemática con metaanálisis de <b>Fradkin, Zazryn y Smoliga (2010)</b>, con 32 estudios de alta calidad, encontró que el calentamiento mejoró el rendimiento en el <b>79 %</b> de los criterios analizados, y casi no hay pruebas de que sea perjudicial.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">¿Por qué funciona? Sube la temperatura del músculo, baja la resistencia viscosa de músculos y articulaciones, acelera la conducción nerviosa y la llegada de oxígeno.</p>
   <p class="small" style="line-height:1.55;margin:0 0 10px">Las <b>series de aproximación</b> son un calentamiento específico: repites el mismo gesto con cargas crecientes (40 %, 60 % y 80 % de tu peso de trabajo) y pocas repeticiones, para preparar el sistema nervioso y ensayar la técnica sin acumular fatiga. Van marcadas como CAL, así que no cuentan para récords ni rangos.</p>`;
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">${prog ? 'Progresión de cargas' : 'Calentamiento'}</h2>${cuerpo}
   <p class="small mut" style="margin:0 0 14px">Fuente: ${prog ? 'ACSM (2009). Progression models in resistance training for healthy adults. Med Sci Sports Exerc, 41(3), 687-708.' : 'Fradkin, Zazryn y Smoliga (2010). Effects of warming-up on physical performance: a systematic review with meta-analysis. J Strength Cond Res, 24(1), 140-148.'}</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
  }
  if (p.tipo === 'empezar') {
    const o = objDe(p.o), pl = p.p, mismo = pl && pl.o === o.id;
    const ej = pl ? pl.e.slice(0, 3).map(x => { const sg = sugerido(x.n, o); return sg ? `<li>${esc(x.n)}: <b>${kg(sg.w)}</b> <span class="mut">(${sg.pct} % de tu 1RM)</span></li>` : ''; }).filter(Boolean) : [];
    return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">Antes de empezar</div><h2 id="pt" style="margin:2px 0 10px">${esc(pl ? pl.n : 'Sesión libre')}</h2>
   ${(() => { const ph = planHoy(); return ph ? `<div class="rmbox">${ph.obj.id === o.id ? `<b>Lo marca tu plan</b> · semana ${ph.sem} · ${esc(ph.b.fase.toLowerCase())}${ph.reps ? ` · series de ${ph.reps} repeticiones` : ''}${ph.descarga ? '<br>Semana de descarga: la mitad de series y un 10 % menos de peso.' : ''}` : `Tu plan pide <b>${esc(ph.obj.n.toLowerCase())}</b> esta sesión. Si eliges otro objetivo, la sesión no seguirá el plan.`}</div>` : ''; })()}
   <p class="small mut" style="margin:0 0 6px">¿Qué objetivo buscas hoy?</p>${chipsObj(o.id, 'pobj')}
   ${paramsObj(o)}
   <p class="small" style="margin:10px 0;line-height:1.5">${esc(o.d)}</p>
   ${pl ? `<p class="small mut" style="margin:0 0 8px">${mismo ? 'Es el objetivo de esta plantilla: se usan sus series, repeticiones y descansos.' : `Se aplicará a los ${pl.e.length} ejercicios: ${o.s} series de ${repsObj(o)} repeticiones y ${o.desc} s de descanso.`} El peso se propone con tu 1RM estimado.</p>` : ''}
   ${ej.length ? `<ul class="small sug">${ej.join('')}</ul>` : ''}
   <button class="btn pri full" type="button" data-empezar>Empezar sesión</button></div>`;
  }
  return '';
}

/* ENTRENAR */
function vEntrenar() {
  const hayEnt = DE_ENT.length || (VIN.length && miEntrenador());
  if (st.seg === 'ent' && !hayEnt) st.seg = 'vynt';
  const ps = st.seg === 'vynt' ? VYNT_PL : st.seg === 'ent' ? DE_ENT : st.seg === 'test' ? [] : MINE;
  return `<div class="top"><div><div class="eyebrow">Entrenar</div><h1>Elige rutina</h1></div><div class="row" style="gap:6px"><button class="btn sm" type="button" data-verplan="${YO}">Plan</button><button class="btn sm" type="button" data-open="objetivos">Objetivos</button><button class="btn sm" type="button" data-open="buscar">Ejercicios</button></div></div>
  <div class="seg" role="group" aria-label="Rutinas"><button type="button" data-seg="vynt" aria-pressed="${st.seg === 'vynt'}">Rutinas VYNT</button><button type="button" data-seg="mias" aria-pressed="${st.seg === 'mias'}">Mis plantillas</button><button type="button" data-seg="test" aria-pressed="${st.seg === 'test'}">Test de RM</button>${hayEnt ? `<button type="button" data-seg="ent" aria-pressed="${st.seg === 'ent'}">De mi entrenador</button>` : ''}</div>
  ${st.seg === 'test' ? vTestLista() : ''}
  ${st.seg === 'ent' && !ps.length ? vacio('rutinas', 'Sin rutinas asignadas', `${esc(miEntrenador()?.nombre || 'Tu entrenador')} aún no te ha asignado ninguna rutina.`, '', 'margin-bottom:12px') : ''}
  ${st.seg === 'mias' ? `<div class="grid2" style="margin-bottom:12px"><button class="btn" type="button" data-open="crear">+ Crear plantilla</button><button class="btn" type="button" data-libre>Sesión libre</button></div>${ps.length ? '' : vacio('rutinas', 'Aún no tienes plantillas', 'Crea una o haz una sesión libre: se guardará como plantilla al terminarla.', '', 'margin-bottom:12px')}` : ''}
  ${ps.map((p, i) => {
    const ms = [...new Set(p.e.map(x => EX[x.n].p))].slice(0, 4); return `<section class="card cut"><div class="row between"><h2 style="margin:0">${esc(p.n)}</h2><span class="eyebrow">${p.e.length} ejercicios</span></div>
   <div style="margin:8px 0 10px">${st.seg === 'ent' ? `<span class="tag objtag">De ${esc(miEntrenador()?.nombre || 'tu entrenador')}</span>` : ''}<span class="tag objtag">${esc(objDe(p.o).n)}</span>${ms.map(m => `<span class="tag">${esc(m)}</span>`).join('')}</div>
   <p class="small mut" style="margin:0 0 10px">${p.e.map(x => esc(x.n)).join(' · ')}</p>
   <div class="row"><button class="btn pri sm" type="button" data-start="${st.seg}:${i}">Empezar</button>${st.seg === 'mias' ? `<button class="btn sm" type="button" data-edit="${i}">Editar</button><button class="btn sm ghost papelera" type="button" data-borrapl="${p.id}" aria-label="Borrar la plantilla ${esc(p.n)}">${ICO_PAPELERA}</button>` : ''}</div></section>`;
  }).join('')}`;
}

/* FICHA DE EJERCICIO */
function vFicha(n) {
  const e = EX[n], r = ranks(YO).ex[n];
  const hist = []; S.filter(s => s.u === YO).forEach(s => { let b = 0, bs = null; s.series.forEach(x => { if (x.ex === n && x.tipo === 'E' && e1(x.w, x.r) > b) { b = e1(x.w, x.r); bs = x; } }); if (b) hist.push([s.t, b, bs.w, bs.r]); });
  const txt = e.d, ix = txt.indexOf('Error típico:'); const pasos = (ix > 0 ? txt.slice(0, ix) : txt).split(/\s?\d\.\s/).filter(x => x.trim());
  const t = umbralesMios(e); const top = R.length - 1;
  return `<button class="back" type="button" data-close>← Volver</button>
  <h1 style="margin:6px 0 8px">${esc(n)}</h1><div style="margin-bottom:10px">${e.cr ? `<span class="tag objtag">${e.cr === YO ? 'Creado por ti' : 'Creado por ' + esc(UID[e.cr]?.n || 'un amigo')}</span>` : ''}<span class="tag">${esc(e.eq)}</span><span class="tag">${esc(e.t)}</span><span class="tag">${esc(M2G[e.p])}</span></div>
  ${e.cr === YO ? `<div class="grid2" style="margin-bottom:12px"><button class="btn" type="button" data-editej="${esc(n)}">Editar</button><button class="btn" type="button" data-borrarej="${e.id}" style="color:var(--rojo)">Borrar</button></div>` : ''}
  ${e.cr ? '' : e.f ? `<div class="foto"><img src="${esc(fotoSrc(e.f, 0))}" alt="${esc(n)}, posición inicial"><img src="${esc(fotoSrc(e.f, 1))}" alt="${esc(n)}, posición final" style="opacity:0"><span class="paso">Inicio</span></div>` : `<div class="nofoto">Sin foto para este ejercicio</div>`}
  <section class="card">${body(m => m === e.p ? 'var(--rojo)' : e.s.includes(m) ? 'var(--rojo2)' : '#26302B', { label: 'Músculos que trabaja' })}
  <div class="legend" style="margin-top:6px"><span><i class="sq" style="background:var(--rojo)"></i>${esc(e.p)}</span>${e.s.map(m => `<span><i class="sq" style="background:var(--rojo2)"></i>${esc(m)}</span>`).join('')}</div></section>
  <section class="card"><div class="row between"><h2 style="margin:0">Ficha técnica</h2><button class="ayuda" type="button" data-porque="planos">¿Qué es esto?</button></div>
  ${e.pl ? `<div class="ftec"><span class="eyebrow">Plano de movimiento</span><b>${esc(e.pl)}</b></div>` : ''}
  ${e.ar ? `<div class="ftec"><span class="eyebrow">Articulaciones y acción</span><ul class="artic">${e.ar.split(' · ').map(a => { const i = a.indexOf(':'); return i > 0 ? `<li><b>${esc(a.slice(0, i))}</b>${esc(a.slice(i))}</li>` : `<li>${esc(a)}</li>`; }).join('')}</ul></div>` : ''}
  <div class="ftec"><span class="eyebrow">Tipo</span><b>${esc(e.t)}${e.t === 'Compuesto' ? ' (varias articulaciones)' : ' (una articulación)'}</b></div>
  ${e.menos.length ? `<div class="ftec"><span class="eyebrow">⬇ Más fácil (regresión)</span><div class="list">${e.menos.map(n => `<button class="item" type="button" data-ex="${esc(n)}">${mini(n)}<span class="grow"><h3>${esc(n)}</h3></span><span class="mut" aria-hidden="true">›</span></button>`).join('')}</div></div>` : ''}
  ${e.mas.length ? `<div class="ftec"><span class="eyebrow">⬆ Más difícil (progresión)</span><div class="list">${e.mas.map(n => `<button class="item" type="button" data-ex="${esc(n)}">${mini(n)}<span class="grow"><h3>${esc(n)}</h3></span><span class="mut" aria-hidden="true">›</span></button>`).join('')}</div></div>` : ''}</section>
  <section class="card"><div class="row between"><h2 style="margin:0">Tu marca</h2>${r ? rk(r.o) : ''}</div>${e.cr ? '<p class="small mut" style="margin:6px 0 0">Es un ejercicio propio: tiene su rango, pero no sube el rango de tus músculos ni cuenta en el ranking con tus amigos.</p>' : ''}
  ${r ? `<p style="margin:6px 0"><b style="font:700 28px 'Barlow Condensed',sans-serif">${kg(r.v)}</b> <span class="mut small">1RM estimado</span></p><p class="small mut" style="margin:0 0 10px">${r.o >= top ? 'Rango máximo' : `Te faltan <b style="color:var(--ink)">${kg(r.next)}</b> para ${esc(R[r.o + 1].n)}`}</p>${chart(hist)}` : '<p class="small mut">Aún no has hecho este ejercicio.</p>'}
  <p class="small mut" style="margin:10px 0 4px">${corporal(e) ? 'Lastre mínimo' : 'Mínimos'} de cada rango ajustados a ti${ME.peso_corporal_kg ? ` (${kg(+ME.peso_corporal_kg)}` : ' (sin peso en tu perfil'}${ME.fecha_nacimiento ? `, ${edadEn(ME.fecha_nacimiento, Date.now())} años)` : ')'}:</p>
  <div class="row" style="flex-wrap:wrap;gap:4px">${t.slice(1).map((v, i) => `<span class="tag" style="border-left:3px solid ${R[i + 1].c}">${esc(R[i + 1].n)} ${kg(v)}</span>`).join('')}</div></section>
  <section class="card"><h2>Cómo se hace</h2><ol class="pasos">${pasos.map(p => `<li>${esc(p.trim())}</li>`).join('')}</ol>${ix > 0 ? `<p class="err">${esc(txt.slice(ix))}</p>` : ''}</section>`;
}
/* gráfica de progreso: degradado, récords en hexágono y un toque para ver cada sesión */
const hexPts = (x, y, r) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 180 * (-90 + 60 * k); return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
const infoPunto = p => `${fdate(p[0])} · ${kg(p[2])} × ${p[3]}${p[4] ? ' · récord' : ''}`;
let chartN = 0;
function chart(h) {
  if (h.length < 2) return '<div class="empty small">Haz más sesiones para ver tu progreso.</div>';
  h = h.map((p, k) => [...p, k === 0 || p[1] > Math.max(...h.slice(0, k).map(q => q[1]))]);
  const W = 340, H = 160, P = 28; const xs = h.map(p => p[0]), ys = h.map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) * .95, y1 = Math.max(...ys) * 1.03;
  const X = v => P + (v - x0) / (x1 - x0 || 1) * (W - P - 10), Y = v => H - 20 - (v - y0) / (y1 - y0 || 1) * (H - 36);
  const pts = h.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' '), id = 'ch' + (++chartN), u = h.length - 1, ancho = Math.max(14, (W - P) / h.length);
  return `<div class="chartw" data-chartid="${id}" data-puntos="${esc(JSON.stringify(h.map(p => [p[0], Math.round(p[1] * 10) / 10, p[2], p[3], p[4]])))}">
  <div class="chartinfo" aria-live="polite"><b>${kg(h[u][1])}</b><span>${esc(infoPunto(h[u]))}</span></div>
  <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progreso del 1RM estimado"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3DBB2E" stop-opacity=".45"/><stop offset="1" stop-color="#3DBB2E" stop-opacity="0"/></linearGradient></defs>
  <line x1="${P}" x2="${W - 8}" y1="${H - 20}" y2="${H - 20}" stroke="#25302A"/><line x1="${P}" x2="${W - 8}" y1="${Y(y1).toFixed(1)}" y2="${Y(y1).toFixed(1)}" stroke="#1C2420" stroke-dasharray="3 4"/>
  <text x="0" y="${Y(y1) + 4}" fill="#7E8C83" font-size="10">${Math.round(y1)}</text><text x="0" y="${H - 22}" fill="#7E8C83" font-size="10">${Math.round(y0)}</text>
  <polygon points="${X(x0).toFixed(1)},${H - 20} ${pts} ${X(x1).toFixed(1)},${H - 20}" fill="url(#${id}g)"/><polyline points="${pts}" fill="none" stroke="#3DBB2E" stroke-width="2.5" stroke-linejoin="round"/>
  <line class="chartsel" x1="${X(h[u][0]).toFixed(1)}" x2="${X(h[u][0]).toFixed(1)}" y1="10" y2="${H - 20}" stroke="#ECF3E8" stroke-opacity=".35" stroke-dasharray="3 3"/>
  ${h.map((p, k) => `<g class="chartpt${k === u ? ' on' : ''}" data-pt="${k}" role="button" tabindex="0" aria-label="${esc(infoPunto(p))}"><rect x="${(X(p[0]) - ancho / 2).toFixed(1)}" y="0" width="${ancho.toFixed(1)}" height="${H}" fill="transparent"/><polygon points="${hexPts(X(p[0]), Y(p[1]), p[4] ? 6.5 : 3.6)}" class="${p[4] ? 'rec' : ''}" stroke="#070908" stroke-width="1"/></g>`).join('')}
  <text x="${P}" y="${H - 4}" fill="#7E8C83" font-size="10">${esc(fdate(x0))}</text><text x="${W - 8}" y="${H - 4}" fill="#7E8C83" font-size="10" text-anchor="end">${esc(fdate(x1))}</text></svg>
  <div class="chartley"><span><i class="hexley"></i>Récord</span><span>Toca un punto para ver la sesión</span></div></div>`;
}
function tocaPunto(g) {
  const w = g.closest('[data-chartid]'); if (!w) return; const h = JSON.parse(w.dataset.puntos), p = h[+g.dataset.pt]; if (!p) return;
  w.querySelectorAll('.chartpt').forEach(x => x.classList.toggle('on', x === g));
  const r = g.querySelector('rect'), cx = (+r.getAttribute('x') + +r.getAttribute('width') / 2).toFixed(1), l = w.querySelector('.chartsel'); l.setAttribute('x1', cx); l.setAttribute('x2', cx);
  w.querySelector('.chartinfo').innerHTML = `<b>${kg(p[1])}</b><span>${esc(infoPunto(p))}</span>`; vibrar('ajuste');
}
document.addEventListener('click', ev => { const g = ev.target.closest && ev.target.closest('.chartpt'); if (g) tocaPunto(g); });
document.addEventListener('keydown', ev => { const v = ev.target.matches && ev.target.matches('[data-verses]:not(button)'); if (v && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.target.click(); return; } });
document.addEventListener('keydown', ev => { const g = ev.target.closest && ev.target.closest('.chartpt'); if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); tocaPunto(g); } });

/* BUSCADOR DE EJERCICIOS */
const bq = { q: '', g: '', eq: '', t: '', pick: null };
function vBuscar() {
  const soloCat = bq.pick === 'plant' && draft && draft.al;
  const lista = Object.values(EX).filter(e => soloCat ? !e.cr : (!e.cr || e.cr === YO)), np = propios().length;
  const eqs = [...new Set(lista.map(e => e.eq))].sort();
  const q = bq.q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const res = lista.filter(e => (soloCat || !bq.mios || e.cr === YO) && (!q || e.n.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q)) && (!bq.g || M2G[e.p] === bq.g) && (!bq.eq || e.eq === bq.eq) && (!bq.t || e.t === bq.t));
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 12px">${bq.pick ? 'Añadir ejercicio' : 'Ejercicios'}</h1>
  <input class="txt" id="q" type="search" placeholder="Busca: press, remo, curl…" value="${esc(bq.q)}" aria-label="Buscar ejercicio" style="margin-bottom:10px">
  ${soloCat ? '' : `<button class="btn full" type="button" data-crearej style="margin-bottom:10px">+ Crear ejercicio <span class="mut small">(${np}/${MAX_PROPIOS})</span></button>`}
  <div class="chips" role="group" aria-label="Grupo">${soloCat ? '' : `<button class="chip" type="button" data-bmios aria-pressed="${!!bq.mios}">Míos</button>`}${['', ...Object.keys(GR)].map(g => `<button class="chip" type="button" data-bg="${esc(g)}" aria-pressed="${bq.g === g}">${g ? esc(g) : 'Todos'}</button>`).join('')}</div>
  <div class="row" style="margin-bottom:12px"><select class="sel" id="feq" aria-label="Equipamiento" style="flex:1"><option value="">Todo el equipamiento</option>${eqs.map(x => `<option ${bq.eq === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
  <select class="sel" id="ft" aria-label="Tipo"><option value="">Cualquier tipo</option><option ${bq.t === 'Compuesto' ? 'selected' : ''}>Compuesto</option><option ${bq.t === 'Aislamiento' ? 'selected' : ''}>Aislamiento</option></select></div>
  <p class="eyebrow">${res.length} ejercicios</p><div class="list">${res.map(e => `<button class="item" type="button" data-${bq.pick ? 'add' : 'ex'}="${esc(e.n)}">${mini(e.n)}<span class="grow"><h3>${esc(e.n)}${e.cr ? ' <span class="tag objtag" style="margin-left:4px">Tuyo</span>' : ''}</h3><span class="small mut">${esc(e.p)} · ${esc(e.eq)}</span></span><span class="mut" aria-hidden="true">${bq.pick ? '+' : '›'}</span></button>`).join('')}${!res.length && bq.mios ? '<div class="empty">Aún no has creado ningún ejercicio.</div>' : ''}</div>`;
}

/* CREAR / EDITAR PLANTILLA */
let draft = null;
function vCrear() {
  const para = draft.al ? (VIN.find(v => v.id_alumno === draft.al)?.nombre || 'tu alumno') : null;
  return `<button class="back" type="button" data-close>← Cancelar</button><h1 style="margin:6px 0 ${para ? 4 : 12}px">${draft.id == null ? (para ? 'Nueva rutina' : 'Nueva plantilla') : (para ? 'Editar rutina' : 'Editar plantilla')}</h1>
  ${para ? `<p class="small mut" style="margin:0 0 12px">Para <b style="color:var(--ink)">${esc(para)}</b>: le aparecerá en Entrenar → De mi entrenador. Solo se pueden usar ejercicios del catálogo.</p>` : ''}
  <label class="eyebrow" for="pn">Nombre</label><input class="txt" id="pn" value="${esc(draft.n)}" placeholder="Pecho y tríceps" maxlength="60" style="margin:4px 0 14px">
  <p class="eyebrow" style="margin:0 0 6px">Objetivo</p>${chipsObj(draft.o, 'dobj')}
  <section class="card" style="padding:12px">${paramsObj(objDe(draft.o))}${draft.e.length ? `<button class="btn sm full" type="button" data-aplicarobj style="margin-top:10px">Aplicar a todos los ejercicios</button>` : ''}</section>
  ${draft.e.length ? draft.e.map((x, i) => `<section class="card"><div class="row between"><h3>${esc(x.n)}</h3><button class="btn sm ghost" type="button" data-rm="${i}" aria-label="Quitar ${esc(x.n)}">✕</button></div>
   <div class="grid3" style="margin-top:8px"><label class="small mut">Series<input class="num" type="number" min="1" max="10" data-f="s" data-i="${i}" value="${x.s}"></label><label class="small mut">Reps<input class="num" type="number" min="1" max="50" data-f="r" data-i="${i}" value="${x.r}"></label><label class="small mut">Descanso (s)<input class="num" type="number" min="0" max="600" step="15" data-f="d" data-i="${i}" value="${x.d}"></label></div></section>`).join('') : '<div class="empty" style="margin-bottom:12px">Añade al menos un ejercicio.</div>'}
  <button class="btn full" type="button" data-open="pick" style="margin-bottom:10px">+ Añadir ejercicio</button>
  <p class="small" id="perr" style="color:var(--rojo);min-height:1.2em;margin:0 0 6px"></p>
  <button class="btn pri full" type="button" data-save ${st.busy ? 'disabled' : ''}>${st.busy ? 'Guardando…' : draft.al ? (draft.id == null ? 'Asignar rutina' : 'Guardar rutina') : 'Guardar plantilla'}</button>
  ${draft.id != null ? `<button class="btn ghost full" type="button" data-delpl style="margin-top:10px;color:var(--rojo)">Borrar plantilla</button>` : ''}`;
}
async function guardarPlantilla() {
  if (sinRed()) return;
  const n = draft.n, rows = id => draft.e.map((x, i) => ({ id_plantilla: id, id_ejercicio: EX[x.n].id, orden: i + 1, series_objetivo: Math.min(10, Math.max(1, x.s | 0)), repeticiones_objetivo: Math.min(50, Math.max(1, x.r | 0)), descanso_seg: Math.min(600, Math.max(0, x.d | 0)) }));
  let id = draft.id;
  if (id == null) {
    id = ok(await sb.from('plantilla').insert({ nombre: n, id_usuario: YO, id_objetivo: draft.o }).select('id_plantilla').single()).id_plantilla;
    if (draft.al) { // ASIGNA antes de INCLUYE, para que la base de datos compruebe que solo lleva ejercicios del catálogo
      const { error } = await sb.from('asigna').insert({ id_plantilla: id, id_usuario: draft.al });
      if (error) { await sb.from('plantilla').delete().eq('id_plantilla', id); throw error; }
    }
  } else {
    ok(await sb.from('plantilla').update({ nombre: n, id_objetivo: draft.o }).eq('id_plantilla', id));
    ok(await sb.from('incluye').delete().eq('id_plantilla', id));
  }
  ok(await sb.from('incluye').insert(rows(id)));
  await recargarPlantillas();
  return id;
}

/* SESIÓN EN DIRECTO */
const LIVE_KEY = () => 'vynt-sesion-' + YO;
function guardarLive() { lsSet(LIVE_KEY(), st.live); }
// Progresión (doble progresión, ACSM 2009: subir un 2-10 % cuando se superan las repeticiones objetivo)
const rInc = (w, v) => w < 20 ? Math.round(v * 2) / 2 : r25(v);
function progresion(n, o, prev) {
  const e = EX[n]; if (!e || !prev) return null;
  const ps = prev.series.filter(x => x.ex === n && x.tipo === 'E'); if (!ps.length) return null;
  if (prev.obj && o && prev.obj !== o.id) return null; // con otro objetivo manda el % del 1RM
  const wt = Math.max(...ps.map(x => x.w)), top = ps.filter(x => x.w === wt);
  const rpes = top.map(x => +x.rpe).filter(Boolean), rpe = rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null;
  const resumen = `${top.length}×${top.map(x => x.r).join('/')} con ${corporal(e) ? (wt ? kg(wt) + ' de lastre' : 'tu peso') : kg(wt)}${rpe ? ` (RPE ${Math.round(rpe * 10) / 10})` : ''}`;
  const pierna = M2G[e.p] === 'Piernas' && e.t === 'Compuesto';
  if (top.every(x => x.r >= o.rmax) && (rpe == null || rpe <= o.rpemax)) {
    const pct = pierna ? 0.05 : 0.025;
    let w = rInc(wt, wt + Math.max(wt * pct, wt < 20 ? 1 : 2.5)); if (w <= wt) w = wt + (wt < 20 ? 1 : 2.5);
    return { tipo: 'sube', w, txt: `Última vez: ${resumen}. Llegaste al tope de ${o.rmax} repeticiones → sube a ${kg(w)} (+${Math.round((w - wt) / (wt || 1) * 100)} %).` };
  }
  if (top.some(x => x.r < o.rmin) && (rpe == null || rpe >= 9.5) && wt > 0) {
    const w = rInc(wt, wt * 0.95);
    return { tipo: 'baja', w, txt: `Última vez: ${resumen}. No llegaste al mínimo de ${o.rmin} repeticiones → baja a ${kg(w)} y consolida la técnica.` };
  }
  return { tipo: 'mantén', w: wt, txt: `Última vez: ${resumen}. Mantén ${corporal(e) && !wt ? 'el ejercicio' : kg(wt)} y suma una repetición por serie hasta llegar a ${o.rmax}.` };
}
function seriesCalentamiento(e, w) { // series de aproximación sobre el peso de trabajo
  if (!e || corporal(e) || !(w >= 20)) return null;
  const pasos = w >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]];
  return pasos.map(([p, r]) => ({ w: Math.max(0, r25(w * p)), r, tipo: 'C', rpe: '', done: false }));
}
function itemDe(n, s, r, d, o) {
  const mk = marks(YO);
  const prev = [...S].reverse().find(x => x.u === YO && !esTest(x) && x.series.some(y => y.ex === n && y.tipo === 'E'));
  const ps = prev ? prev.series.filter(x => x.ex === n && x.tipo === 'E') : []; const last = ps[ps.length - 1];
  const rt = EX[n] && !corporal(EX[n]) ? rmTest(n) : null, rmRef = rt && o ? pesoDesdeRM(n, rt.v, r, o) : null;
  const testNuevo = !!rmRef && (!prev || rt.t >= prev.t); // un test más reciente que la última sesión manda sobre la progresión
  const sg = o ? sugerido(n, o) : null, pr = o && !testNuevo ? progresion(n, o, prev) : null;
  const otroObj = prev && o && prev.obj && prev.obj !== o.id;
  const w0 = testNuevo ? rmRef.w : ME.progresion_automatica && pr ? pr.w : last && !otroObj ? last.w : sg ? sg.w : last ? last.w : 0;
  return { n, d, sets: Array.from({ length: s }, () => ({ w: w0, r, tipo: 'E', rpe: '', done: false })), prev: last ? `${kg(last.w)} × ${last.r}` : '—', best: mk[n] ? mk[n].v : 0, sug: sg, prog: pr, progAplicada: !!(ME.progresion_automatica && pr), rm: rt, rmRef };
}
function primerosDeGrupo(items) { const vistos = new Set(), r = new Set(); items.forEach((it, i) => { const g = M2G[EX[it.n]?.p]; if (g && !vistos.has(g)) { vistos.add(g); r.add(i); } }); return r; }
function anadirCalentamiento(it) { const w = (it.sets.find(x => x.tipo === 'E') || {}).w; const c = seriesCalentamiento(EX[it.n], +w); if (!c) return false; it.sets = [...c, ...it.sets]; it.cal = true; return true; }
function startLive(p, oid) {
  if (st.live) { st.pendingStart = p; if (!confirmarDescartar()) return; st.pendingStart = undefined; }
  const o = objDe(oid ?? (p && p.o)), mismo = p && p.o === o.id;
  const ph = planHoy(), pm = ph && ph.obj.id === o.id ? ph : null; // la sesión sigue el plan si el objetivo es el del bloque
  st.panel = null;
  st.live = { n: p ? p.n : 'Sesión libre', pl: p ? p.id : null, obj: o.id, t0: Date.now(), items: p ? p.e.map(it => pm && pm.reps ? itemDe(it.n, mismo ? it.s : o.s, pm.reps, mismo ? it.d : o.desc, o) : mismo ? itemDe(it.n, it.s, it.r, it.d, o) : itemDe(it.n, o.s, repsObj(o), o.desc, o)) : [],
    plan: pm ? { n: pm.p.n, sem: pm.sem, fase: pm.b.fase, descarga: pm.descarga, reps: pm.reps } : null };
  if (pm && pm.descarga) st.live.items.forEach(it => { // descarga: la mitad de series efectivas y un 10 % menos de peso
    const ef = it.sets.filter(x => x.tipo === 'E'), paso = pasoPeso(it.n);
    it.sets = ef.slice(0, Math.max(1, Math.ceil(ef.length / 2))).map(x => ({ ...x, w: Math.max(0, Math.round(+x.w * 0.9 / paso) * paso) }));
    it.prog = null; it.progAplicada = false; // en la descarga no se sube peso
  });
  if (ME.calentamiento_automatico) { const pg = primerosDeGrupo(st.live.items); st.live.items.forEach((it, i) => { if (pg.has(i)) anadirCalentamiento(it); }); }
  st.sheet = null; guardarLive(); render(); $('scr').scrollTop = 0;
}
function confirmarDescartar() {
  const algo = st.live.items.some(it => it.sets.some(s => s.done));
  if (!algo) return true;
  st.confirm = true; render(); return false;
}
function vLive() {
  const L = st.live; const el = Math.floor((Date.now() - L.t0) / 60000);
  const o = objDe(L.obj), ver = ME.mostrar_sugerencias !== false, pg = primerosDeGrupo(L.items);
  return `<div class="top"><div><div class="eyebrow">En curso · ${el} min · ${esc(o.n)}</div><h1>${esc(L.n)}</h1></div><button class="btn pri sm" type="button" data-finish ${st.busy ? 'disabled' : ''}>${st.busy ? 'Guardando…' : 'Terminar'}</button></div>
  <section class="card cut marcador"><div><div class="small mut">Volumen de la sesión</div><div class="marc">${rueda('livevol', volLive(L))}<small> kg</small></div></div><div style="text-align:right"><div class="small mut">Series</div><div class="marc lima">${rueda('liveser', seriesLive(L))}</div></div></section>
  ${L.plan ? `<div class="rmbox" style="margin-bottom:12px"><b>Plan · ${esc(L.plan.n)}</b> · semana ${L.plan.sem} · ${esc(L.plan.fase.toLowerCase())}${L.plan.reps ? ` · series de ${L.plan.reps} repeticiones` : ''}${L.plan.descarga ? '<br>Semana de descarga: la mitad de series y un 10 % menos de peso.' : ''}</div>` : ''}
  ${L.items.length ? '' : '<div class="empty" style="margin-bottom:12px">Añade el primer ejercicio para empezar.</div>'}
  ${L.items.map((it, i) => `<section class="card cut"><div class="row between"><button class="back" type="button" data-ex="${esc(it.n)}" style="color:var(--ink);font-size:17px">${esc(it.n)} ›</button><button class="btn sm ghost" type="button" data-rmit="${i}" aria-label="Quitar ${esc(it.n)}">✕</button></div>
    <button class="ayuda comohacer" type="button" data-ex="${esc(it.n)}" aria-label="Ver cómo se hace ${esc(it.n)}: fotos, músculos y ficha técnica">Ver cómo se hace ›</button>
   <p class="small mut" style="margin:0 0 2px">Objetivo: ${o.rmin}–${o.rmax} reps · RPE ${o.rpemin}–${o.rpemax} · Descanso ${it.d}s</p>
   ${it.rm && it.rmRef ? `<div class="rmbox"><b>1RM ${kg(Math.round(it.rm.v * 10) / 10)}</b> · test del ${esc(fdate(it.rm.t))}<br>${esc(o.n)}${esPotencia(o) ? '' : ` a RPE ${(o.rpemin + o.rpemax) / 2} (${it.rmRef.rir} en reserva)`}: <b>${kg(it.rmRef.w)}</b> (${it.rmRef.pct} %). Rango del objetivo: ${kg(Math.round(it.rm.v * o.pmin / 100))}–${kg(Math.round(it.rm.v * o.pmax / 100))}.</div>` : ''}
   <p class="small mut" style="margin:0 0 8px">${it.sug && !it.prog && !it.rm ? `Sugerido: <b style="color:var(--lima)">${kg(it.sug.w)}</b> (${it.sug.pct} % de tu 1RM) · ` : ''}Anterior: ${esc(it.prev)}${it.best ? ` · Récord ${kg(it.best)}` : ''}</p>
   ${ver && it.prog ? `<div class="sugbox ${it.prog.tipo}"><p>${it.prog.tipo === 'sube' ? '📈' : it.prog.tipo === 'baja' ? '↘' : '➡'} ${esc(it.prog.txt)}</p><div class="row">${it.prog.w !== +(it.sets.find(x => x.tipo === 'E') || {}).w && !it.progAplicada ? `<button class="btn sm pri" type="button" data-aplicaprog="${i}">Aplicar ${kg(it.prog.w)}</button>` : it.progAplicada ? '<span class="small" style="color:var(--lima)">✓ Aplicada</span>' : ''}<button class="ayuda" type="button" data-porque="progresion">¿Por qué?</button></div></div>` : ''}
   ${ver && pg.has(i) && !it.cal && seriesCalentamiento(EX[it.n], +(it.sets.find(x => x.tipo === 'E') || {}).w) ? `<div class="sugbox"><p>🔥 Primer ejercicio de ${esc(M2G[EX[it.n].p].toLowerCase())}: añade series de aproximación antes de las efectivas.</p><div class="row"><button class="btn sm" type="button" data-calent="${i}">+ Calentamiento</button><button class="ayuda" type="button" data-porque="calentamiento">¿Por qué?</button></div></div>` : ''}
   <div class="setrow sethead"><span>#</span><span>Tipo</span><span style="text-align:center">Kg <span class="mut" style="letter-spacing:0">(±${String(pasoPeso(it.n)).replace('.', ',')})</span></span><span>Reps</span><span></span><span></span></div>
   ${it.sets.map((s, j) => `<div class="setrow${s.done ? ' done' : ''}${st.sello === i + ':' + j ? ' sellando' : ''}"><b>${j + 1}</b>
    <button class="tipo${s.tipo === 'C' ? ' c' : ''}" type="button" data-tipo="${i}:${j}" aria-label="Tipo de serie: ${s.tipo === 'C' ? 'calentamiento' : 'efectiva'}">${s.tipo === 'C' ? 'CAL' : 'EFE'}</button>
    <div class="ajuste"><button class="aj" type="button" data-aj="${i}:${j}:-1" aria-label="Bajar ${String(pasoPeso(it.n)).replace('.', ',')} kg">‹</button><input class="num" type="number" inputmode="decimal" step="${pasoPeso(it.n)}" min="0" data-w="${i}:${j}" value="${s.w}" aria-label="Kilos serie ${j + 1}"><button class="aj" type="button" data-aj="${i}:${j}:1" aria-label="Subir ${String(pasoPeso(it.n)).replace('.', ',')} kg">›</button></div>
    <input class="num" type="number" inputmode="numeric" min="1" data-r="${i}:${j}" value="${s.r}" aria-label="Repeticiones serie ${j + 1}">
    <button class="chk" type="button" data-done="${i}:${j}" aria-pressed="${s.done}" aria-label="Serie ${j + 1} hecha">${s.done ? '<svg class="sello" viewBox="0 0 40 34" aria-hidden="true"><polygon points="0,0 32,0 40,8 40,34 8,34 0,26"/><path d="M10,17 L17,24 L30,10"/></svg>' : '✓'}</button>
    <button class="delset" type="button" data-delset="${i}:${j}" aria-label="Quitar serie ${j + 1}">✕</button>
    <div class="rpelin"><span>RPE</span><select class="sel" data-rpe="${i}:${j}" aria-label="RPE serie ${j + 1}"><option value="">–</option>${[6, 7, 8, 9, 10].map(v => `<option ${String(s.rpe) === String(v) ? 'selected' : ''}>${v}</option>`).join('')}</select>${j === 0 ? '<button class="ayuda" type="button" data-ayuda="rpe" aria-label="Qué es el RPE">?</button>' : ''}${it.rm && s.tipo === 'E' ? `<span class="pctrm" data-pct="${i}:${j}">${pctRM(it, s.w)}</span>` : ''}</div></div>`).join('')}
   <button class="btn sm ghost" type="button" data-addset="${i}">+ Serie</button></section>`).join('')}
  <button class="btn full" type="button" data-open="pickLive" style="margin-bottom:10px">+ Añadir ejercicio</button>
  <p class="small mut">CAL = calentamiento: no cuenta para récords ni rangos. Las series sin marcar con ✓ no se guardan.</p>
  <button class="btn ghost full" type="button" data-discard style="margin-top:6px;color:var(--rojo)">Descartar sesión</button>`;
}
/* SIN CONEXIÓN: las sesiones terminadas sin red se guardan en el móvil y se suben al volver la conexión */
const PEND_KEY = () => 'vynt_pend_' + YO, AUTH_KEY = 'sb-hwcttyychoedsvvuktqb-auth-token';
const pendientes = () => lsGet(PEND_KEY()) || [];
const esRed = e => !navigator.onLine || /fetch|network|load failed|tiempo/i.test(String(e && (e.message || e)));
function sesDePend(P) {
  const series = []; P.items.forEach(it => it.sets.forEach(x => series.push({ ex: it.n, w: x.w, r: x.r, tipo: x.tipo, rpe: x.rpe })));
  return { id: P.tmp, pend: true, n: P.n, t: P.t0, dur: P.dur, series, likes: new Set(), u: YO, bw: P.bw, obj: P.obj, pl: P.pl };
}
async function subirSesion(P) { // inserta plantilla (si es libre), sesión y series. Si la sesión ya estaba subida no la duplica
  const t0 = new Date(P.t0);
  const ya = ok(await sb.from('sesion').select('id_sesion').eq('id_usuario', YO).eq('fecha', ymd(t0)).eq('hora_inicio', hms(t0)).limit(1));
  if (ya.length) return ya[0].id_sesion;
  let pl = P.pl;
  if (pl == null) { // sesión libre: al registrarla se registra también su plantilla
    const nombre = `${P.n} ${t0.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
    pl = ok(await sb.from('plantilla').insert({ nombre, id_usuario: YO, id_objetivo: P.obj }).select('id_plantilla').single()).id_plantilla;
    ok(await sb.from('incluye').insert(P.items.map((it, i) => ({ id_plantilla: pl, id_ejercicio: EX[it.n].id, orden: i + 1, series_objetivo: Math.min(10, it.sets.length), repeticiones_objetivo: Math.max(1, Math.min(50, it.sets[0].r | 0)), descanso_seg: it.d }))));
  }
  const ses = sesDePend(P);
  const row = ok(await sb.from('sesion').insert({ nombre: P.n, fecha: ymd(t0), hora_inicio: hms(t0), duracion_min: P.dur, peso_corporal_kg: P.bw, id_objetivo: P.obj, id_usuario: YO, id_plantilla: pl }).select('id_sesion').single());
  const num = {};
  const rows = ses.series.map(x => ({ id_sesion: row.id_sesion, id_ejercicio: EX[x.ex].id, numero_serie: (num[x.ex] = (num[x.ex] || 0) + 1), peso_kg: x.w, repeticiones: x.r, tipo: x.tipo === 'C' ? 'Calentamiento' : 'Efectiva', rpe: x.rpe }));
  const ins = await sb.from('serie').insert(rows);
  if (ins.error) { await sb.from('sesion').delete().eq('id_sesion', row.id_sesion); throw ins.error; }
  return row.id_sesion;
}
let sincronizando = false;
async function sincronizar() {
  if (sincronizando || !YO || !navigator.onLine) return;
  const cola = pendientes(); if (!cola.length) return;
  sincronizando = true; estadoRed();
  try { await sb.auth.getSession(); } catch { } // renueva el token si caducó mientras no había red
  let subidas = 0;
  for (const P of cola) {
    try { await subirSesion(P); subidas++; lsSet(PEND_KEY(), pendientes().filter(x => x.tmp !== P.tmp)); }
    catch (e) { console.error(e); if (esRed(e)) break; }
  }
  sincronizando = false;
  if (subidas) {
    try { await recargarPlantillas(); await cargarUsuario(); await guardarLogros(); } catch (e) { console.error(e); }
    toast(subidas === 1 ? 'Sesión sin conexión subida' : `${subidas} sesiones sin conexión subidas`);
    if (!document.activeElement?.matches('input,select')) render();
  }
  estadoRed();
}
function estadoRed() { // aviso arriba cuando no hay conexión o hay sesiones por subir
  const n = YO ? pendientes().length : 0, off = !navigator.onLine;
  let el = $('red');
  if (!YO || (!off && !n)) { if (el) el.remove(); return; }
  if (!el) { $('app').insertAdjacentHTML('afterbegin', '<div id="red" class="red" role="status"></div>'); el = $('red'); }
  el.className = 'red' + (off ? '' : ' sube');
  el.textContent = off ? `Sin conexión${n ? ` · ${n} ${n === 1 ? 'sesión' : 'sesiones'} por subir` : ' · tus sesiones se guardan en el móvil'}` : sincronizando ? 'Subiendo sesiones…' : `${n} ${n === 1 ? 'sesión' : 'sesiones'} por subir`;
}
function sinRed() { if (navigator.onLine) return false; toast('Necesitas conexión para esto.'); return true; }
window.addEventListener('online', () => { estadoRed(); sincronizar(); });
window.addEventListener('offline', estadoRed);

async function finishLive() {
  const L = st.live;
  const hechas = L.items.map(it => ({ it, sets: it.sets.filter(s => s.done && s.w >= 0 && s.r > 0) })).filter(x => x.sets.length);
  if (!hechas.length) { toast('Marca al menos una serie como hecha.'); return; }
  st.busy = true; render();
  const before = ranks(YO), mkB = marks(YO);
  const P = { tmp: 'p' + L.t0, n: L.n, pl: L.pl, obj: L.obj || objDe().id, t0: L.t0, dur: Math.max(1, Math.round((Date.now() - L.t0) / 60000)), bw: +ME.peso_corporal_kg || null,
    items: hechas.map(({ it, sets }) => ({ n: it.n, d: it.d, sets: sets.map(s => ({ w: +s.w, r: +s.r, tipo: s.tipo, rpe: s.rpe ? +s.rpe : null })) })) };
  let ses = sesDePend(P), offline = false;
  try {
    if (!navigator.onLine) throw new Error('network');
    ses.id = await subirSesion(P); ses.pend = false;
    if (L.pl == null) { await recargarPlantillas(); ses.pl = MINE[0]?.id; }
  } catch (e) {
    console.error(e);
    if (!esRed(e)) { toast('No se pudo guardar la sesión. Inténtalo otra vez.'); st.busy = false; render(); return; }
    lsSet(PEND_KEY(), [...pendientes().filter(x => x.tmp !== P.tmp), P]); offline = true; // se sube sola al volver la conexión
  }
  S.push(ses);
  const after = ranks(YO), mkA = marks(YO);
  const recs = Object.entries(mkA).filter(([n, o]) => o.t === ses.t && (!mkB[n] || o.v > mkB[n].v));
  const ups = MUS.filter(m => after.mus[m] > before.mus[m]).map(m => [m, before.mus[m], after.mus[m]]);
  const nl = offline ? [] : await guardarLogros();
  st.live = null; st.rest = null; guardarLive(); st.celeb = { s: ses, recs, ups, nl, offline }; vibrar(ups.length ? 'rango' : recs.length ? 'record' : 'serie');
  st.busy = false; render(); estadoRed();
  if (offline) toast('Sin conexión: la sesión se ha guardado en el móvil y se subirá sola.');
}
/* tarjeta para stories (9:16): se dibuja en un canvas de 1080 × 1920 y se comparte como imagen */
function mapaStory(hoy, r) {
  const F = FORMAS[ME.mapa_muscular === 'Mujer' ? 'mujer' : 'hombre'];
  const pts = L => L.map(p => p.join(',')).join(' '), espejo = ['', ' transform="translate(200,0) scale(-1,1)"'];
  const pelo = L => L ? espejo.map(t => `<g${t}><polygon fill="#1E2622" points="${pts(L)}"/></g>`).join('') : '';
  const vista = (parts, ox, back) => {
    let g = `<g transform="translate(${ox},0)">${back ? '' : pelo(F.pelo_frente)}<polygon fill="#141A16" stroke="#25302A" stroke-width="1" points="${pts(F.sil)}"/>`;
    espejo.forEach(t => { g += `<g${t}>` + parts.map(([m, ps]) => ps.map(pl => `<polygon fill="${hoy.has(m) ? R[r.mus[m]].c : '#2A3530'}" stroke="#070908" stroke-width="0.8" points="${pts(pl)}"/>`).join('')).join('') + '</g>'; });
    return g + (back ? pelo(F.pelo_espalda) + (F.coleta ? `<polygon fill="#1E2622" points="${pts(F.coleta)}"/>` : '') : pelo(F.flequillo)) + '</g>';
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="786" height="1050" viewBox="34 0 262 350">${vista(F.front, 0, false)}${vista(F.back, 130, true)}</svg>`;
}
const svgImg = svg => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ko; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
async function crearStory(c) {
  const K = 3, cv = document.createElement('canvas'); cv.width = 360 * K; cv.height = 640 * K;
  const g = cv.getContext('2d'); g.scale(K, K);
  try { await Promise.all(['700 52px "Barlow Condensed"', '600 12px Barlow', '700 22px Barlow', '400 11px Barlow'].map(f => document.fonts.load(f))); } catch { }
  const COND = '"Barlow Condensed", "Arial Narrow", sans-serif', BAR = 'Barlow, Arial, sans-serif';
  const chaflan = (x, y, w, h, k, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w - k, y); g.lineTo(x + w, y + k); g.lineTo(x + w, y + h); g.lineTo(x + k, y + h); g.lineTo(x, y + h - k); g.closePath(); g.fill(); };
  const texto = (t, x, y, font, col, esp = 0, al = 'left') => { g.font = font; g.fillStyle = col; g.textAlign = al; try { g.letterSpacing = esp + 'px'; } catch { } g.fillText(t, x, y); try { g.letterSpacing = '0px'; } catch { } };
  g.fillStyle = '#070908'; g.fillRect(0, 0, 360, 640);
  g.strokeStyle = 'rgba(61,187,46,.07)'; g.lineWidth = 1;
  for (let x = 0; x <= 360; x += 20) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, 640); g.stroke(); }
  for (let y = 0; y <= 640; y += 20) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(360, y + .5); g.stroke(); }
  g.save(); g.globalAlpha = .06; g.strokeStyle = '#3DBB2E'; g.lineWidth = 14 * 4.2; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(210 + 42, 120 + 42); g.lineTo(210 + 210, 120 + 378); g.lineTo(210 + 378, 120 + 42); g.stroke(); g.restore();
  chaflan(20, 22, 30, 30, 8, '#3DBB2E'); texto('V', 35, 45, `700 20px ${COND}`, '#051204', 0, 'center'); texto('VYNT', 58, 44, `700 20px ${COND}`, '#ECF3E8', 3.6);
  const f = new Date(c.s.t), dia = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'][f.getDay()] + ' ' + f.getDate() + ' ' + MESES[f.getMonth()].slice(0, 3).toUpperCase();
  texto(dia, 340, 42, `600 12px ${BAR}`, '#9AA79F', 1.7, 'right');
  texto(((ME.nombre || '').split(' ')[0] || 'VYNT').toUpperCase() + ' HA ENTRENADO', 20, 84, `600 12px ${BAR}`, '#3DBB2E', 2.4);
  let tam = 52, nom = (c.s.n || 'Sesión').toUpperCase(); g.font = `700 ${tam}px ${COND}`; while (g.measureText(nom).width > 320 && tam > 30) { tam -= 2; g.font = `700 ${tam}px ${COND}`; }
  texto(nom, 20, 84 + tam * .95, `700 ${tam}px ${COND}`, '#ECF3E8', 1);
  const r = ranks(YO), hoy = musculosSesion(c.s);
  const mapa = await svgImg(mapaStory(hoy, r)); g.drawImage(mapa, 68, 150, 224, 299);
  const sers = c.s.series.filter(x => x.tipo === 'E').length, v = vol(c.s);
  [[v >= 1000 ? (v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' t' : fmt(v) + ' kg', 'volumen'], [String(sers), 'series'], [c.s.dur + ' min', 'duración']].forEach(([n, l], i) => {
    const x = 20 + i * 109.3; chaflan(x, 460, 103.3, 58, 14, '#0E1210'); texto(n, x + 10, 490, `700 24px ${COND}`, '#ECF3E8'); texto(l, x + 10, 507, `400 11px ${BAR}`, '#9AA79F');
  });
  const top = c.ups.length ? c.ups.reduce((a, b) => b[2] > a[2] ? b : a) : null, rec = c.recs[0];
  const [o, t1, t2] = top ? [top[2], 'SUBIDA DE RANGO · ' + R[top[2]].n.toUpperCase(), top[0].toUpperCase()]
    : rec ? [r.glob, 'NUEVO RÉCORD', (rec[0] + ' ' + kg(rec[1].v)).toUpperCase()]
    : [r.glob, 'NIVEL ' + R[r.glob].n.toUpperCase(), hoy.size + ' MÚSCULOS TRABAJADOS'];
  chaflan(20, 528, 320, 70, 14, '#3DBB2E');
  const ins = await svgImg(insignia(o, 54).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); g.drawImage(ins, 32, 536, 54, 54);
  texto(t1, 98, 556, `700 11px ${BAR}`, '#051204', 2);
  let t2t = 22; g.font = `700 ${t2t}px ${COND}`; while (g.measureText(t2).width > 230 && t2t > 14) { t2t--; g.font = `700 ${t2t}px ${COND}`; }
  texto(t2, 98, 581, `700 ${t2t}px ${COND}`, '#051204');
  texto('ENTRENA CONMIGO', 20, 624, `600 11px ${BAR}`, '#9AA79F', 1.3); texto('VYNT-FIT.VERCEL.APP', 340, 624, `600 11px ${BAR}`, '#9AA79F', 1.3, 'right');
  return new Promise(ok => cv.toBlob(ok, 'image/png'));
}
async function compartirStory() {
  const c = st.celeb; if (!c) return;
  st.storyBusy = true; render();
  try {
    const blob = await crearStory(c), file = new File([blob], 'vynt-story.png', { type: 'image/png' });
    let hecho = false;
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Mi entreno en VYNT' }); hecho = true; } catch (e) { if (e.name === 'AbortError') hecho = true; }
    }
    if (!hecho) { const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = 'vynt-story.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); toast('Imagen descargada: súbela a tus stories.'); }
  } catch (e) { toast('No se ha podido crear la imagen.'); }
  st.storyBusy = false; render();
}
function vCeleb() {
  const c = st.celeb; const top = c.ups.length ? c.ups.reduce((a, b) => b[2] > a[2] ? b : a) : null;
  return `<div class="celeb" role="dialog" aria-modal="true" aria-label="Resumen de la sesión">
  ${top ? `<div class="eyebrow" style="color:${R[top[2]].c}">Subida de rango</div><div class="subida" style="--c:${R[top[2]].c}"><i class="sflash" aria-hidden="true"></i><i class="saro" aria-hidden="true"></i>${insignia(top[2], 132, { anim: true })}</div><div class="stxt"><div class="bigrank" style="color:${R[top[2]].c}">${esc(R[top[2]].n)}</div><p style="margin:0">${esc(top[0])}: de ${esc(R[top[1]].n)} a ${esc(R[top[2]].n)}</p></div>` : `<div class="eyebrow">Sesión guardada</div><div class="bigrank">${esc(c.s.n)}</div>`}
  <div class="grid3"><div class="stat"><b>${c.s.dur}</b><span>minutos</span></div><div class="stat"><b>${rueda('celkg' + c.s.t, vol(c.s), 0)}</b><span>kg movidos</span></div><div class="stat"><b>${c.recs.length}</b><span>récords</span></div></div>
  ${(() => { const hoy = musculosSesion(c.s); if (!hoy.size) return ''; const r = ranks(YO), ul = ultimoEntreno(YO), alguno = MUS.some(m => frio(ul, m));
    return `<section class="card cut" style="margin:0"><h2>Músculos de hoy</h2><div style="max-width:250px;margin:0 auto">${body(m => r.mus[m] > 0 || ul[m] ? R[r.mus[m]].c : '#26302B', { label: 'Músculos trabajados hoy', cls: m => hoy.has(m) ? ' late' : frio(ul, m) })}</div>
    <div class="legend" style="margin-top:4px"><span><i class="sq late-sq"></i>Trabajados hoy</span>${alguno ? '<span><i class="sq" style="background:#5F6B64"></i>Más de 7 días sin trabajar</span>' : ''}</div></section>`; })()}
  ${c.recs.length ? `<section class="card" style="margin:0"><h2>Nuevos récords</h2>${c.recs.map(([n, o]) => `<p style="margin:4px 0">📈 <b>${esc(n)}</b> · ${kg(o.v)}</p>`).join('')}</section>` : ''}
  ${c.ups.length > 1 ? `<section class="card" style="margin:0"><h2>Más subidas</h2>${c.ups.map(([m, a, b]) => `<p style="margin:4px 0">${esc(m)}: ${rk(b)}</p>`).join('')}</section>` : ''}
  ${c.nl.length ? `<section class="card" style="margin:0"><h2>Logros nuevos</h2>${c.nl.map(n => { const l = LOGROS.find(x => x.n === n); return l ? `<p style="margin:4px 0">${l.i} <b>${esc(n)}</b> · <span class="mut">${esc(l.d)}</span></p>` : ''; }).join('')}</section>` : ''}
  ${c.offline ? '<div class="sugbox baja" style="margin:0"><p class="small" style="margin:0">Sin conexión: la sesión está guardada en el móvil y se subirá sola cuando vuelvas a tener red. Tus amigos la verán entonces.</p></div>' : ''}
  <button class="btn full" type="button" data-story ${st.storyBusy ? 'disabled' : ''}>${st.storyBusy ? 'Creando imagen…' : 'Compartir en stories'}</button>
  <button class="btn pri full" type="button" data-celeb>Continuar</button></div>`;
}
function vLogro(n) {
  const l = LOGROS.find(x => x.n === n); if (!l) return '';
  const got = OBT.has(n), p = progresoLogro(n);
  const pct = p ? Math.max(got ? 100 : 3, Math.min(100, Math.round(p.v / p.max * 100))) : 0;
  const fecha = OBTF[n] ? new Date(OBTF[n] + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return `<div class="velo" data-cerrarlogro></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="lgt" id="hoja">
   <span class="asa" aria-hidden="true"></span>
   <div class="row" style="gap:14px;align-items:center"><span class="lgic${got ? '' : ' off'}" aria-hidden="true">${l.i}</span>
   <div><div class="eyebrow" style="color:${got ? 'var(--lima)' : 'var(--mut)'}">${got ? 'Conseguido' : 'Pendiente'}</div><h2 id="lgt" style="margin:2px 0 0">${esc(n)}</h2></div></div>
   <p style="margin:14px 0 4px;font-weight:600">Cómo se consigue</p><p class="mut" style="margin:0 0 14px">${esc(l.d)}</p>
   ${got ? `<p class="small" style="margin:0 0 14px">🏅 Lo conseguiste${fecha ? ' el ' + esc(fecha) : ''}.</p>` : p ? `<span class="bar" style="height:10px"><i style="width:${pct}%;background:var(--lima)"></i></span><p class="small mut" style="margin:6px 0 14px">${esc(p.txt)}</p>` : ''}
   <button class="btn full" type="button" data-cerrarlogro>Cerrar</button></div>`;
}
function vConfirm() {
  return `<div class="celeb" role="dialog" aria-modal="true" aria-label="Descartar sesión"><div class="eyebrow" style="color:var(--rojo)">Atención</div><div class="bigrank" style="font-size:40px">¿Descartar la sesión?</div>
  <p class="mut" style="margin:0">Las series que has marcado no se guardarán.</p>
  <button class="btn full" type="button" data-confirm="no">Seguir entrenando</button><button class="btn pri full" type="button" data-confirm="si" style="background:var(--rojo);border-color:var(--rojo)">Descartar</button></div>`;
}

/* TEST DE RM (pestaña de Entrenar): 1RM directo (protocolo NSCA) o estimado con Epley (3–10 repeticiones) */
let tst = null;
const CAL_TEST = [[0.4, 8, 60], [0.6, 5, 120], [0.8, 3, 180], [0.9, 1, 180]]; // % del RM esperado, repeticiones, descanso (s)
const ejerciciosTest = () => Object.keys(EX).filter(n => !corporal(EX[n])).sort((a, b) => a.localeCompare(b, 'es'));
function vTestLista() {
  const hechos = [...new Set(S.filter(s => s.u === YO && esTest(s)).flatMap(s => s.series.filter(x => x.tipo === 'E').map(x => x.ex)))]
    .map(n => [n, rmTest(n)]).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t);
  const viejo = t => Date.now() - t > 56 * 864e5;
  return `<section class="card cut"><h2>Mide tu RM</h2><p class="small mut" style="margin:0 0 10px">Haz un test y VYNT calculará el peso de cada serie a partir de él.</p>
   <button class="btn pri full" type="button" data-nuevotest>Hacer un test</button></section>
  <section class="card"><div class="row between"><h2 style="margin:0">Tus RM</h2><button class="ayuda" type="button" data-porque="rm">¿Por qué?</button></div>
   ${hechos.length ? `<div class="list">${hechos.map(([n, r]) => `<button class="item" type="button" data-nuevotest="${esc(n)}" aria-label="Repetir el test de ${esc(n)}"><span class="grow"><h3>${esc(n)}</h3><span class="small mut">Test del ${esc(fdate(r.t))}${viejo(r.t) ? ' · <span style="color:var(--oro)">conviene repetirlo</span>' : ''}</span></span><b class="rmval">${kg(Math.round(r.v * 10) / 10)}</b><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>
   <p class="small mut" style="margin:10px 0 0">Conviene repetirlo cada 6–8 semanas. Toca uno para repetirlo.</p>` : '<p class="small mut" style="margin:6px 0 0">Aún no has hecho ningún test. Mientras tanto, los pesos salen de tus series.</p>'}</section>`;
}
function nuevoTest(n) {
  const ej = ejerciciosTest(), ex = n && ej.includes(n) ? n : ej.includes('Press banca') ? 'Press banca' : ej[0];
  tst = { fase: 'conf', ex, met: 'est', ints: [], cal: [], w: 0, r: 5, ref: 0 };
  st.sheet = 'test'; render();
}
function refTest(n) { // lo que esperamos que levantes una vez: último test o 1RM estimado con tus series
  const rt = rmTest(n), m = marks(YO)[n]; return Math.max(rt ? rt.v : 0, m && m.v ? m.v : 0);
}
function empezarTest() {
  const ref = refTest(tst.ex), paso = pasoPeso(tst.ex), red = v => Math.max(0, Math.round(v / paso) * paso);
  tst.fase = 'hacer'; tst.t0 = Date.now();
  if (tst.met === 'dir') { tst.ref = red(ref); tst.cal = CAL_TEST.map(() => false); tst.ints = [{ w: red(ref * 0.95), ok: null }]; }
  else { tst.w = red(ref ? ref / (1 + 6 / 30) : 0); tst.r = 6; }
  render(); $('scr').scrollTop = 0;
}
function marcarIntento(v) {
  const [k, bien] = v.split(':').map(Number), x = tst.ints[k]; if (!x || !(x.w > 0)) return;
  x.ok = !!bien; vibrar(bien ? 'serie' : 'ajuste');
  const paso = pasoPeso(tst.ex);
  if (k === tst.ints.length - 1 && tst.ints.length < 5) { // propone el siguiente intento: +2,5 % si salió, −2,5 % si no
    const w = bien ? Math.max(x.w + paso, Math.ceil(x.w * 1.025 / paso) * paso) : Math.max(0, Math.floor(x.w * 0.975 / paso) * paso);
    tst.ints.push({ w, ok: null });
  }
  render();
}
function resultadoTest() {
  if (!tst) return 0;
  if (tst.met === 'dir') return Math.max(0, ...tst.ints.filter(x => x.ok && x.w > 0).map(x => x.w));
  return tst.w > 0 && tst.r >= 1 ? Math.round(e1(tst.w, Math.min(tst.r, 10)) * 10) / 10 : 0;
}
function vResultadoTest() {
  const res = resultadoTest(); if (!res) return '';
  const antes = marks(YO)[tst.ex];
  return `<section class="card cut rmres" id="rmres"><div class="row between"><span class="eyebrow">Resultado</span><b class="rmgrande">${kg(res)}</b></div>
   <p class="small" style="margin:4px 0 10px;line-height:1.5">${antes && antes.v ? `Antes estimábamos ${kg(Math.round(antes.v))} con tus series. ` : ''}Desde ahora, tus sesiones de ${esc(tst.ex.toLowerCase())} calcularán el peso a partir de ${kg(res)}.</p>
   <button class="btn pri full" type="button" data-tstguardar ${tst.guardando ? 'disabled' : ''}>${tst.guardando ? 'Guardando…' : 'Guardar test'}</button></section>`;
}
function pintaCal() { // recalcula el calentamiento en el sitio
  const paso = pasoPeso(tst.ex), red = v => Math.max(0, Math.round(v / paso) * paso);
  CAL_TEST.forEach(([p, r], k) => { const el = document.querySelector(`[data-calw="${k}"]`); if (el) el.textContent = `${tst.ref ? kg(red(tst.ref * p)) : '—'} × ${r}`; });
}
function pintaTest() { // actualiza el resultado sin repintar la pantalla (para no perder el foco del teclado)
  const el = $('rmres'), h = vResultadoTest();
  if (el && h) el.outerHTML = h; else if (el) el.remove(); else if (h) { const ref = $('rmhueco'); if (ref) ref.insertAdjacentHTML('afterend', h); }
}
function vTest() {
  if (!tst) return `<button class="back" type="button" data-close>← Volver</button>`;
  const peligro = tst.met === 'dir' || EX[tst.ex].eq === 'Barra';
  if (tst.fase === 'conf') return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 12px">Test de RM</h1>
   <section class="card cut"><label class="small mut" for="tstex">Ejercicio</label>
    <select class="sel" id="tstex" data-tstex style="width:100%;margin-top:6px">${ejerciciosTest().map(n => `<option ${n === tst.ex ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></section>
   <section class="card cut"><div class="small mut" style="margin-bottom:6px">Método</div>
    <div class="chips" role="group" aria-label="Método del test"><button class="chip" type="button" data-tstmet="dir" aria-pressed="${tst.met === 'dir'}">1RM directo</button><button class="chip" type="button" data-tstmet="est" aria-pressed="${tst.met === 'est'}">Estimado · 3–10 rep.</button></div>
    <p class="small" style="margin:8px 0 0;line-height:1.5">${tst.met === 'dir' ? 'Calientas de forma progresiva y haces intentos de una sola repetición, subiendo el peso hasta el máximo que puedas levantar con buena técnica. Es la medida más exacta.' : 'Haces una serie hasta casi el fallo con un peso que puedas mover entre 3 y 10 veces, y el RM se estima con la fórmula de Epley. Es más seguro si no tienes experiencia, como recomienda la NSCA.'}</p></section>
   ${peligro ? `<section class="card aviso"><p class="small" style="margin:0;line-height:1.5"><b>Seguridad:</b> en press banca y sentadilla, hazlo con alguien que te ayude o con barras de seguridad. Para si notas dolor o la técnica se rompe.</p></section>` : ''}
   <button class="btn pri full" type="button" data-tstempezar>Empezar el test</button>`;
  const cab = `<button class="back" type="button" data-close>← Volver</button><div class="eyebrow" style="margin-top:6px">Test · ${esc(tst.ex)}</div><h1 style="margin:2px 0 12px">${tst.met === 'dir' ? '1RM directo' : 'RM estimado'}</h1>`;
  if (tst.met === 'est') return cab + `<section class="card cut"><p class="small" style="margin:0 0 10px;line-height:1.5">Calienta con 2 o 3 series ligeras. Después haz <b>una serie hasta casi el fallo</b> (de 3 a 10 repeticiones) y apunta el peso y las repeticiones.</p>
    <div class="grid2"><label class="small mut">Kilos<input class="num" type="number" inputmode="decimal" step="${pasoPeso(tst.ex)}" min="0" data-tstw value="${tst.w || ''}" style="margin-top:4px"></label>
    <label class="small mut">Repeticiones<input class="num" type="number" inputmode="numeric" min="1" max="20" data-tstr value="${tst.r}" style="margin-top:4px"></label></div>
    <p class="small mut" style="margin:8px 0 0">Con más de 10 repeticiones la estimación pierde precisión, así que se calcula como si fueran 10.</p></section>
    <i id="rmhueco"></i>${vResultadoTest()}`;
  const paso = pasoPeso(tst.ex), red = v => Math.max(0, Math.round(v / paso) * paso);
  return cab + `<section class="card cut"><h2>Calentamiento</h2><label class="small mut" style="display:block;margin-bottom:8px">Peso que crees que puedes levantar una vez <input class="num" type="number" inputmode="decimal" step="${paso}" min="0" data-tstref value="${tst.ref || ''}" style="margin-top:4px" aria-describedby="calnota"></label>
    <div class="list">${CAL_TEST.map(([p, r, d], k) => `<div class="tstrow${tst.cal[k] ? ' hecha' : ''}"><span class="small mut">${Math.round(p * 100)} %</span><b data-calw="${k}">${tst.ref ? kg(red(tst.ref * p)) : '—'} × ${r}</b><span class="small mut">${d / 60} min</span><button class="chk" type="button" data-tstcal="${k}" aria-pressed="${!!tst.cal[k]}" aria-label="Calentamiento ${k + 1} hecho">✓</button></div>`).join('')}</div>
    <p class="small mut" id="calnota" style="margin:8px 0 0">El calentamiento se recalcula si cambias el peso de arriba.</p></section>
   <section class="card cut"><div class="row between"><h2 style="margin:0">Intentos</h2><span class="small mut">3–5 min de descanso</span></div>
    <div class="list" style="margin-top:6px">${tst.ints.map((x, k) => `<div class="tstrow int"><span class="small mut">Intento ${k + 1}</span>
     <input class="num" type="number" inputmode="decimal" step="${paso}" min="0" data-tstiw="${k}" value="${x.w || ''}" aria-label="Kilos del intento ${k + 1}" ${x.ok != null ? 'disabled' : ''}>
     <button class="chk${x.ok === true ? ' si' : ''}" type="button" data-tstok="${k}:1" aria-pressed="${x.ok === true}" aria-label="Intento ${k + 1} conseguido" ${x.ok != null ? 'disabled' : ''}>✓</button>
     <button class="chk no${x.ok === false ? ' si' : ''}" type="button" data-tstok="${k}:0" aria-pressed="${x.ok === false}" aria-label="Intento ${k + 1} fallado" ${x.ok != null ? 'disabled' : ''}>✕</button></div>`).join('')}</div>
    <p class="small mut" style="margin:8px 0 0">${tst.ints.length >= 5 && tst.ints.every(x => x.ok != null) ? 'Ya has hecho 5 intentos: con más, la fatiga falsea el resultado.' : 'Tras cada intento, la app propone el siguiente: un 2,5 % más si salió y un 2,5 % menos si no. Lo ideal es encontrar el máximo en 3–5 intentos.'}</p></section>
   <i id="rmhueco"></i>${vResultadoTest()}`;
}
async function guardarTestRM() {
  const res = resultadoTest(); if (!res || tst.guardando || sinRed()) return;
  const n = tst.ex, e = EX[n], paso = pasoPeso(n), red = v => Math.max(0, Math.round(v / paso) * paso);
  const series = tst.met === 'dir'
    ? [...CAL_TEST.filter((c, k) => tst.cal[k] && tst.ref).map(([p, r]) => ({ w: red(tst.ref * p), r, tipo: 'Calentamiento' })), ...tst.ints.filter(x => x.ok && x.w > 0).map(x => ({ w: x.w, r: 1, tipo: 'Efectiva' }))]
    : [{ w: tst.w, r: tst.r, tipo: 'Efectiva' }];
  tst.guardando = true; render();
  let sid = null;
  try {
    const t0 = new Date(tst.t0 || Date.now()), oid = objPor(/fuerza m/i).id, nombre = `Test de RM · ${n}`; // un test de 1RM es trabajo de fuerza máxima
    // la plantilla del test se crea ya archivada: cada SESIÓN necesita su PLANTILLA, pero no debe salir en tus listas
    const pl = ok(await sb.from('plantilla').insert({ nombre, id_usuario: YO, id_objetivo: oid, archivada: true }).select('id_plantilla').single()).id_plantilla;
    ok(await sb.from('incluye').insert({ id_plantilla: pl, id_ejercicio: e.id, orden: 1, series_objetivo: 1, repeticiones_objetivo: tst.met === 'dir' ? 1 : Math.min(tst.r, 10), descanso_seg: 180 }));
    sid = ok(await sb.from('sesion').insert({ nombre, fecha: ymd(t0), hora_inicio: hms(t0), duracion_min: Math.max(1, Math.round((Date.now() - t0) / 60000)), peso_corporal_kg: +ME.peso_corporal_kg || null, id_objetivo: oid, id_usuario: YO, id_plantilla: pl, tipo: 'Test' }).select('id_sesion').single()).id_sesion;
    ok(await sb.from('serie').insert(series.map((x, i) => ({ id_sesion: sid, id_ejercicio: e.id, numero_serie: i + 1, peso_kg: x.w, repeticiones: x.r, tipo: x.tipo, rpe: null }))));
    await cargarUsuario(); await guardarLogros();
    tst = null; st.sheet = null; st.tab = 'entrenar'; st.seg = 'test'; render(); vibrar('record');
    toast(`RM guardado: ${kg(res)} en ${n.toLowerCase()}`);
  } catch (err) {
    console.error(err); if (sid) await sb.from('sesion').delete().eq('id_sesion', sid);
    tst.guardando = false; render(); toast('No se pudo guardar el test. Revisa la conexión.');
  }
}

/* CORREGIR UNA SESIÓN YA GUARDADA */
// Solo las mías y ya subidas. Al guardar se borran o actualizan las series; Supabase recalcula
// el volumen (serie_recalcula_volumen) y los récords y rangos (serie_recalcula_marcas).
/* PLAN: temporalización hacia un objetivo */
// Periodización por bloques (Issurin, 2010): mesociclos de 3-5 semanas que concentran una cualidad
// (acumulación → intensificación → realización), cada uno con una semana de descarga al final.
// Los programas periodizados mejoran más la fuerza que los no periodizados (Rhea y Alderman, 2004; Williams y col., 2017).
// El plan es la planificación (PLAN y sus BLOQUES); las sesiones siguen siendo las de siempre y toman el objetivo del bloque.
let PLANES = [], pd = null; // planes cargados (los míos y los de mis alumnos) y borrador del plan que se está creando
const objPor = re => OBJ.find(o => re.test(o.n)) || OBJ[0];
const O_FUERZA = () => objPor(/fuerza/i), O_HIPER = () => objPor(/hipertrofia/i), O_POT = () => objPor(/potencia/i);
const planActivo = (uid = YO) => PLANES.find(p => p.u === uid && p.estado === 'Activo');
const dParse = s => new Date(s + 'T00:00:00').getTime();
const hoy0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const semanasPlan = p => p.bloques.reduce((a, b) => a + b.sem, 0);
const semanaPlan = (p, t = Date.now()) => Math.floor((t - dParse(p.ini)) / (7 * DAY)) + 1;
function bloqueEn(p, sem) { // { b, i, k (semana dentro del bloque), descarga }
  let a = 0;
  for (let i = 0; i < p.bloques.length; i++) { const b = p.bloques[i]; if (sem <= a + b.sem) { const k = sem - a; return { b, i, k, descarga: b.fase !== 'Test' && b.sem >= 3 && k === b.sem }; } a += b.sem; }
  return null;
}
const FASE_TXT = {
  'Acumulación': 'Más volumen con cargas moderadas para ganar músculo.',
  'Intensificación': 'Menos series y más peso: lo ganado se convierte en fuerza.',
  'Realización': 'Pocas repeticiones muy pesadas: pico de fuerza antes del test.',
  'Ondulante': 'Cada sesión de la semana cambia de objetivo: hipertrofia, fuerza y potencia.',
  'Test': 'Semana ligera y test de RM para comprobar si has llegado.'
};
async function cargarPlanes() {
  const ids = [YO, ...misAlumnos().map(v => v.id_alumno)];
  try {
    const ps = ok(await sb.from('plan').select('*').in('id_usuario', ids).order('fecha_creacion'));
    const pid = ps.map(p => p.id_plan);
    const [bl, ap, mj, as, pf] = pid.length ? (await Promise.all(['bloque', 'apunta_a', 'mejora', 'aspira_a', 'planifica'].map(t => sb.from(t).select('*').in('id_plan', pid)))).map(ok) : [[], [], [], [], []];
    const de = (rows, id) => rows.find(r => r.id_plan === id);
    PLANES = ps.map(p => ({
      id: p.id_plan, n: p.nombre, tipo: p.tipo_meta, v0: p.valor_inicial != null ? +p.valor_inicial : null, meta: p.valor_meta != null ? +p.valor_meta : null,
      ini: p.fecha_inicio, fin: p.fecha_fin, dias: p.dias_semana, modelo: p.modelo, estado: p.estado, u: p.id_usuario, t: Date.parse(p.fecha_creacion),
      bloques: bl.filter(b => b.id_plan === p.id_plan).sort((a, b) => a.n_bloque - b.n_bloque).map(b => ({ fase: b.fase, sem: b.semanas, obj: b.id_objetivo })),
      ex: EXID[de(ap, p.id_plan)?.id_ejercicio]?.n || null, mus: MUSN[de(mj, p.id_plan)?.id_musculo] || null,
      rango: (() => { const r = de(as, p.id_plan); return r ? R.findIndex(x => x.id === r.id_rango) : null; })(),
      ent: de(pf, p.id_plan)?.id_usuario || null
    })).filter(p => p.bloques.length);
  } catch (e) { console.warn('planes', e); PLANES = []; }
}
const sesionesDe = uid => uid === YO ? S : (ALUS[uid]?.full || ALUS[uid]?.ses28 || []);
function rmActual(uid, n, desde = 0) { // último test con ese ejercicio o, si no, mejor 1RM estimado (Epley) desde una fecha
  let test = null, best = 0;
  sesionesDe(uid).forEach(s => {
    if (s.u !== uid || s.t < desde) return;
    const xs = s.series.filter(x => x.ex === n && x.tipo === 'E'); if (!xs.length) return;
    const v = Math.max(...xs.map(x => e1(x.w, x.r)));
    if (esTest(s) && (!test || s.t >= test.t)) test = { v, t: s.t };
    best = Math.max(best, v);
  });
  return Math.round((desde ? Math.max(best, test ? test.v : 0) : test ? test.v : best) * 10) / 10;
}
function rangoMusculo(uid, m) { // orden del rango actual de un músculo
  if (uid === YO) return ranks(YO).mus[m] || 0;
  if (!ALUS[uid]) return 0;
  return conAlumno(uid, sesionesDe(uid), id => ranks(id).mus[m] || 0);
}
function generarBloques(tipo, W, modelo, gObj) {
  const test = tipo === 'Marca' ? 1 : 0, Rs = Math.max(1, W - test), n = Math.max(1, Math.round(Rs / 4));
  const sizes = Array.from({ length: n }, (_, i) => Math.floor(Rs / n) + (i < Rs % n ? 1 : 0));
  const fase = i => tipo === 'General' ? (i % 2 ? 'Intensificación' : 'Acumulación')
    : modelo === 'Ondulante' ? 'Ondulante'
      : n === 1 ? 'Intensificación' : i === n - 1 ? (n === 2 ? 'Intensificación' : 'Realización') : i === n - 2 && n > 2 ? 'Intensificación'
        : (i === n - 3 || i % 2 === 0) ? 'Acumulación' : 'Intensificación';
  const b = sizes.map((s, i) => { const f = fase(i); return { fase: f, sem: s, obj: tipo === 'General' ? gObj : f === 'Acumulación' ? O_HIPER().id : O_FUERZA().id }; });
  if (test) b.push({ fase: 'Test', sem: 1, obj: O_FUERZA().id });
  return b;
}
function planHoy(uid = YO) { // qué toca hoy según el plan activo: { p, sem, b, k, descarga, obj, reps }
  const p = planActivo(uid); if (!p) return null;
  const sem = semanaPlan(p); if (sem < 1 || sem > semanasPlan(p)) return null;
  const x = bloqueEn(p, sem); if (!x) return null;
  let obj = objDe(x.b.obj);
  if (x.b.fase === 'Ondulante') { // periodización ondulante diaria: rota el objetivo con cada sesión de la semana
    const desde = dParse(p.ini) + (sem - 1) * 7 * DAY, n = S.filter(s => s.u === uid && s.t >= desde && !esTest(s)).length;
    obj = [O_HIPER(), O_FUERZA(), O_POT()][n % 3];
  }
  const reps = x.b.fase === 'Realización' ? Math.max(obj.rmin, Math.min(3, obj.rmax)) : null;
  return { p, sem, ...x, obj, reps };
}
function progresoPlan(p) {
  const W = semanasPlan(p), sem = Math.min(W, Math.max(1, semanaPlan(p))), ini = dParse(p.ini), fin = ini + W * 7 * DAY;
  const terminado = Date.now() >= fin, dias = Math.max(0, Math.min(Date.now(), fin) - ini) / DAY;
  const hechas = sesionesDe(p.u).filter(s => s.u === p.u && s.t >= ini && s.t < fin && !esTest(s)).length;
  const esperadas = Math.floor(p.dias * dias / 7), adh = esperadas ? hechas / esperadas : 1;
  const frac = Math.min(1, dias / (W * 7)), r = { W, sem, terminado, hechas, esperadas, adh, frac };
  const fracRitmo = terminado ? 1 : Math.max(0, sem - 2) / W; // las dos primeras semanas no se exige progreso
  if (p.tipo === 'Marca' && p.ex) {
    r.act = Math.max(rmActual(p.u, p.ex, ini), p.v0 || 0);
    r.cumplida = r.act >= p.meta;
    // las ganancias de fuerza no son lineales y el pico llega al final: basta con ir al 70 % del ritmo lineal
    r.ritmo = r.cumplida || !p.v0 || r.act >= p.v0 + (p.meta - p.v0) * fracRitmo * 0.7;
  } else if (p.tipo === 'Rango' && p.mus) {
    r.act = rangoMusculo(p.u, p.mus); r.cumplida = r.act >= p.rango; r.ritmo = r.cumplida || adh >= 0.75;
  } else { r.cumplida = terminado && adh >= 0.75; r.ritmo = adh >= 0.75; }
  r.bien = r.ritmo && (adh >= 0.75 || esperadas < 2);
  return r;
}
const barraSemanas = (p, sem) => `<div class="plbar" aria-hidden="true">${p.bloques.flatMap(b => Array.from({ length: b.sem }, (_, k) => b.fase !== 'Test' && b.sem >= 3 && k === b.sem - 1 ? 'd' : '')).map((c, i) => `<i class="${i + 1 < sem ? 'h' : i + 1 === sem ? 'a' : ''} ${c}"></i>`).join('')}</div>`;
const metaTxt = p => p.tipo === 'Marca' ? `${p.ex || 'Marca'} · ${kg(p.meta)}` : p.tipo === 'Rango' ? `${p.mus || 'Músculo'} a ${R[p.rango]?.n || 'un rango más'}` : `${objDe(p.bloques[0]?.obj).n}`;
function statsPlan(p, r) {
  const c3 = p.tipo === 'Marca' ? [`${num1(r.act || 0)}`, p.v0 ? 'RM ahora' : 'RM estimado', num1(p.meta), 'meta']
    : p.tipo === 'Rango' ? [esc(R[r.act]?.n || '—'), 'rango ahora', esc(R[p.rango]?.n || '—'), 'meta']
      : [`${r.hechas}`, 'sesiones hechas', `${r.esperadas}`, 'previstas hasta hoy'];
  return `<div class="grid3" style="margin:4px 0 8px"><div class="stat"><b>${c3[0]}</b><span>${c3[1]}</span></div><div class="stat"><b>${c3[2]}</b><span>${c3[3]}</span></div><div class="stat" style="border-left-color:${r.cumplida || r.bien ? 'var(--lima)' : 'var(--oro)'}"><b style="color:${r.cumplida || r.bien ? 'var(--lima)' : 'var(--oro)'}">${r.cumplida ? '★' : r.bien ? '✓' : '!'}</b><span>${r.cumplida ? 'meta lograda' : r.bien ? 'a buen ritmo' : 'vas por detrás'}</span></div></div>`;
}
function nombreEnt(id) { return id === YO ? 'ti' : (VIN.find(v => v.id_entrenador === id)?.nombre || 'tu entrenador'); }
function vPlanCard(p, desdeInicio) { // resumen del plan para Inicio y la ficha del alumno
  const r = progresoPlan(p), x = !r.terminado && bloqueEn(p, r.sem), ph = p.u === YO && planHoy();
  const semHechas = sesionesDe(p.u).filter(s => s.u === p.u && !esTest(s) && s.t >= dParse(p.ini) + (r.sem - 1) * 7 * DAY).length;
  const nota = r.terminado ? (r.cumplida ? '¡Has llegado a la meta! Cierra el plan para empezar otro.' : 'Se ha acabado el plazo. Ciérralo y, si quieres, crea otro con lo aprendido.')
    : x.b.fase === 'Test' ? (p.ex ? `Semana de test: haz el test de RM de ${esc(p.ex)}.` : 'Última semana: comprueba tu progreso.')
      : x.descarga ? 'Semana de descarga: la mitad de series y un 10 % menos de peso para recuperarte.'
        : `Esta semana: <b>${Math.min(semHechas, p.dias)} de ${p.dias}</b> sesiones${ph ? ` · hoy toca <b>${esc(ph.obj.n.toLowerCase())}</b>` : ''}.`;
  const aviso = !r.terminado && !r.bien && r.esperadas >= 2 ? `<p class="small" style="margin:6px 0 0;color:var(--oro)">${r.adh < 0.75 ? `Llevas ${r.hechas} de ${r.esperadas} sesiones previstas.` : 'Tu RM aún no sube al ritmo previsto.'} Si no llegas, puedes cerrar el plan y crear otro con más tiempo.</p>` : '';
  return `<section class="card cut" style="border:1px solid var(--lima)"><div class="row between"><span class="eyebrow">${p.u === YO ? (p.ent ? `Plan de ${esc(nombreEnt(p.ent))}` : 'Tu plan') : 'Plan'}</span><span class="small mut">${r.terminado ? 'Terminado' : `Semana ${r.sem} de ${r.W}`}</span></div>
   <h2 style="margin:4px 0 0">${esc(p.n)}</h2><p class="small mut" style="margin:2px 0 0">Hasta el ${esc(fechaCorta(dParse(p.ini) + r.W * 7 * DAY - DAY))}</p>
   ${barraSemanas(p, r.terminado ? r.W + 1 : r.sem)}
   ${x ? `<div class="row between small"><span>Bloque ${x.i + 1} · ${esc(x.b.fase)}</span><span class="mut">${esc(x.b.fase === 'Ondulante' ? 'Objetivo variable' : objDe(x.b.obj).n)}</span></div>` : ''}
   ${statsPlan(p, r)}
   <div class="rmbox" style="margin:0">${nota}</div>${aviso}
   ${desdeInicio ? `<button class="btn full" type="button" data-verplan="${p.u}" style="margin-top:10px">Ver el plan</button>` : ''}</section>`;
}
function abrirPlan(uid) { st.planU = uid; pd = null; st.sheet = 'plan'; render(); $('scr').scrollTop = 0; }
function nuevoPlan(uid) {
  const fin = new Date(hoy0() + 12 * 7 * DAY);
  pd = { u: uid, tipo: 'Marca', ex: null, v0: 0, meta: 0, mus: null, rango: null, gobj: O_HIPER().id, fin: ymd(fin), dias: 3, modelo: 'Bloques', bloques: null, err: '' };
  const ej = ejerciciosTest(); pdEjercicio(ej.includes('Press banca') ? 'Press banca' : ej[0]);
  pdMusculo('Pecho');
  st.planU = uid; st.sheet = 'plan'; render(); $('scr').scrollTop = 0;
}
function pdEjercicio(n) { pd.ex = n; pd.v0 = rmActual(pd.u, n); pd.meta = pd.v0 ? r25(pd.v0 * 1.1) : 0; pd.bloques = null; }
function pdMusculo(m) { pd.mus = m; const a = rangoMusculo(pd.u, m); pd.rango = Math.min(R.length - 1, a + 1); pd.bloques = null; }
const pdSemanas = () => Math.max(4, Math.min(52, Math.round((dParse(pd.fin) - hoy0()) / (7 * DAY))));
function pdBloques() { if (!pd.bloques) pd.bloques = generarBloques(pd.tipo, pdSemanas(), pd.tipo === 'General' ? 'Bloques' : pd.modelo, pd.gobj); return pd.bloques; }
function viabilidad() { // orientativa: progreso semanal necesario para llegar a la meta
  if (pd.tipo !== 'Marca') return '';
  if (!(pd.meta > 0)) return '<p class="small mut" style="margin:0">Escribe la marca que quieres conseguir.</p>';
  if (!(pd.v0 > 0)) return '<p class="small mut" style="margin:0">Sin un RM de partida no podemos decirte si es realista. Escríbelo o haz antes un test de RM.</p>';
  if (pd.meta <= pd.v0) return '<p class="small" style="margin:0;color:var(--oro)">Ya levantas eso: pon una meta por encima de tu RM actual.</p>';
  const W = semanasPlan({ bloques: pdBloques() }), sube = (pd.meta / pd.v0 - 1) * 100, semana = sube / W;
  const nivel = semana <= 0.5 ? ['Realista', 'var(--lima)'] : semana <= 1 ? ['Ambicioso, pero posible', 'var(--lima)'] : ['Muy difícil en ese plazo', 'var(--oro)'];
  const prop = semana > 1 ? Math.min(52, Math.ceil(sube / 0.75) + 1) : 0;
  return `<p class="small" style="margin:0"><b style="color:${nivel[1]}">${nivel[0]}:</b> +${num1(sube)} % en ${W} semanas (${num1(semana)} % por semana).${prop ? ` Para ir a un ritmo razonable necesitarías unas ${prop} semanas.` : ''}</p>${prop ? `<button class="btn sm" type="button" data-pdprop="${prop}" style="margin-top:6px">Usar ${prop} semanas</button>` : ''}`;
}
function vPlanForm() {
  const uid = pd.u, alu = uid !== YO ? ALUS[uid] : null, bl = pdBloques(), W = semanasPlan({ bloques: bl });
  const finReal = ymd(new Date(hoy0() + W * 7 * DAY - DAY));
  const act = pd.tipo === 'Rango' ? rangoMusculo(uid, pd.mus) : 0;
  const tipos = [['Marca', 'Una marca'], ['Rango', 'Un rango'], ['General', 'Objetivo general']];
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 4px">Nuevo plan${alu ? ` para ${esc(alu.nombre)}` : ''}</h1>
  <p class="small mut" style="margin:0 0 12px">Elige una meta y una fecha. VYNT reparte el tiempo en bloques y cada sesión tomará el objetivo del bloque en el que estés.</p>
  <section class="card cut"><h2>¿Qué quieres conseguir?</h2><div class="chips" role="group" aria-label="Tipo de meta">${tipos.map(([k, l]) => `<button class="chip" type="button" data-pdtipo="${k}" aria-pressed="${pd.tipo === k}">${l}</button>`).join('')}</div>
   ${pd.tipo === 'Marca' ? `<label class="fld"><span class="eyebrow">Ejercicio</span><select class="sel" id="pdex" style="width:100%">${ejerciciosTest().map(n => `<option ${n === pd.ex ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <div class="grid2"><label class="fld"><span class="eyebrow">RM ahora (kg)</span><input class="txt" id="pdv0" type="number" inputmode="decimal" min="0" step="0.5" value="${pd.v0 || ''}" placeholder="—"></label><label class="fld"><span class="eyebrow">Meta (kg)</span><input class="txt" id="pdmeta" type="number" inputmode="decimal" min="0" step="0.5" value="${pd.meta || ''}"></label></div>
    <p class="small mut" style="margin:-4px 0 0">${pd.v0 ? 'El RM sale de tu último test o de tus series (Epley). Puedes cambiarlo.' : 'Sin datos de este ejercicio: escribe tu RM o haz un test antes.'}</p>`
    : pd.tipo === 'Rango' ? `<label class="fld"><span class="eyebrow">Músculo</span><select class="sel" id="pdmus" style="width:100%">${MUS.map(m => `<option ${m === pd.mus ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
    <p class="small" style="margin:0 0 8px">Ahora: ${rk(act)}</p>
    ${act >= R.length - 1 ? '<p class="small" style="margin:0;color:var(--oro)">Ya tiene el rango más alto. Elige otro músculo.</p>' : `<label class="fld"><span class="eyebrow">Rango que quieres alcanzar</span><select class="sel" id="pdrango" style="width:100%">${R.map((x, i) => i > act ? `<option value="${i}" ${i === pd.rango ? 'selected' : ''}>${esc(x.n)}</option>` : '').join('')}</select></label>`}`
      : `<p class="small mut" style="margin:0 0 6px">Objetivo del plan</p>${chipsObj(pd.gobj, 'pdobj')}<p class="small mut" style="margin:0">Se mide por las sesiones que haces frente a las previstas.</p>`}
  </section>
  <section class="card cut"><h2>Plazo</h2><div class="grid2"><label class="fld"><span class="eyebrow">Fecha de fin</span><input class="txt" id="pdfin" type="date" value="${esc(pd.fin)}" min="${ymd(new Date(hoy0() + 28 * DAY))}" max="${ymd(new Date(hoy0() + 364 * DAY))}"></label>
   <label class="fld"><span class="eyebrow">Días por semana</span><select class="sel" id="pddias" style="width:100%">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option ${n === pd.dias ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
   <div id="pdviab">${viabilidad()}</div></section>
  ${pd.tipo !== 'General' ? `<section class="card cut"><h2>Cómo organizarlo</h2><div class="chips" role="group" aria-label="Modelo">${[['Bloques', 'Por bloques · recomendado'], ['Ondulante', 'Ondulante']].map(([k, l]) => `<button class="chip" type="button" data-pdmod="${k}" aria-pressed="${pd.modelo === k}">${l}</button>`).join('')}</div>
   <p class="small mut" style="margin:0">${pd.modelo === 'Bloques' ? 'Un objetivo por bloque: primero hipertrofia, luego fuerza y al final el pico.' : 'Cada sesión de la semana cambia de objetivo (hipertrofia, fuerza, potencia). Va bien si te aburre repetir.'}</p></section>` : ''}
  <section class="card cut"><div class="row between"><h2 style="margin:0">Tus bloques</h2><span class="small mut">${W} semanas · hasta el ${esc(fechaCorta(dParse(finReal)))}</span></div>
   <p class="small mut" style="margin:4px 0 8px">Puedes alargar o acortar cada bloque entre 3 y 6 semanas. La última semana de cada uno es de descarga.</p>
   ${bl.map((b, i) => `<div class="plblq"><div class="row between"><b>${i + 1} · ${esc(b.fase)}</b><span class="small mut">${esc(b.fase === 'Ondulante' ? 'Hipertrofia, fuerza y potencia' : objDe(b.obj).n)}</span></div>
    <div class="row between" style="gap:8px"><span class="small mut grow">${esc(FASE_TXT[b.fase])}</span>${b.fase === 'Test' ? '<span class="small">1 sem.</span>' : `<span class="row" style="gap:4px;flex:none"><button class="btn sm" type="button" data-pdsem="${i}:-1" aria-label="Una semana menos en el bloque ${i + 1}" ${b.sem <= 3 ? 'disabled' : ''}>−</button><b style="min-width:42px;text-align:center">${b.sem} sem.</b><button class="btn sm" type="button" data-pdsem="${i}:1" aria-label="Una semana más en el bloque ${i + 1}" ${b.sem >= 6 || W >= 52 ? 'disabled' : ''}>+</button></span>`}</div></div>`).join('')}
   <button class="ayuda" type="button" data-porque="plan" style="margin-top:8px">¿Por qué así?</button></section>
  <p class="msg e" id="pdmsg">${esc(pd.err || '')}</p>
  <button class="btn pri full" type="button" data-guardaplan ${st.busy ? 'disabled' : ''}>${st.busy ? 'Guardando…' : alu ? `Asignar plan a ${esc(alu.nombre)}` : 'Crear plan'}</button>`;
}
function vPlan() {
  if (pd) return vPlanForm();
  const uid = st.planU || YO, alu = uid !== YO ? ALUS[uid] : null, p = planActivo(uid);
  const viejos = PLANES.filter(x => x.u === uid && x.estado !== 'Activo').sort((a, b) => b.t - a.t);
  const puedeEditar = p && (p.u === YO || p.ent === YO);
  const r = p && progresoPlan(p);
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 10px">${alu ? `Plan de ${esc(alu.nombre)}` : 'Tu plan'}</h1>
  ${p ? vPlanCard(p) : vacio('rutinas', alu ? 'Sin plan activo' : 'Aún no tienes un plan', alu ? `Crea un plan para ${esc(alu.nombre)}: una meta, una fecha y los bloques para llegar.` : 'Elige una meta (una marca, un rango o un objetivo general) y una fecha. VYNT reparte el tiempo en bloques.', `<button class="btn pri" type="button" data-nuevoplan="${uid}">Crear plan</button>`, 'margin-bottom:12px')}
  ${p ? `<section class="card cut"><h2>Bloques</h2>${p.bloques.map((b, i) => { let a = 0; for (let j = 0; j < i; j++) a += p.bloques[j].sem; const o = objDe(b.obj); return `<div class="plblq${!r.terminado && r.sem > a && r.sem <= a + b.sem ? ' act' : ''}"><div class="row between"><b>${i + 1} · ${esc(b.fase)}</b><span class="small mut">${b.fase === 'Ondulante' ? 'Variable' : `${esc(o.n)} · ${o.pmin}–${o.pmax} %`}</span></div>
    <div class="plsem">${Array.from({ length: b.sem }, (_, k) => `<span class="${b.fase !== 'Test' && b.sem >= 3 && k === b.sem - 1 ? 'd' : ''}${!r.terminado && r.sem === a + k + 1 ? ' a' : ''}">S${a + k + 1}</span>`).join('')}</div><span class="small mut">${esc(FASE_TXT[b.fase])}</span></div>`; }).join('')}
   <button class="ayuda" type="button" data-porque="plan" style="margin-top:8px">¿Por qué por bloques?</button></section>
   ${p.u === YO && p.ex && bloqueEn(p, r.sem)?.b.fase === 'Test' && !r.terminado ? `<button class="btn pri full" type="button" data-plantest style="margin-bottom:10px">Hacer el test de RM de ${esc(p.ex)}</button>` : ''}
   ${puedeEditar ? (r.terminado ? `<div class="grid2" style="margin-bottom:10px"><button class="btn pri" type="button" data-cierraplan="Cumplido">Meta cumplida</button><button class="btn" type="button" data-cierraplan="No cumplido">No llegué</button></div>` : `<button class="btn ghost full" type="button" data-cierraplan="Cancelado" style="color:var(--rojo)">Dejar este plan</button>`)
      : '<p class="small mut">Este plan lo ha creado tu alumno: solo él puede cambiarlo.</p>'}` : ''}
  ${viejos.length ? `<section class="card"><h2>Planes anteriores</h2><div class="list">${viejos.map(x => `<div class="item"><span class="grow"><h3>${esc(x.n)}</h3><span class="small mut">${esc(fechaCorta(dParse(x.ini)))} – ${esc(fechaCorta(dParse(x.fin)))}</span></span><span class="tag ${x.estado === 'Cumplido' ? 'objtag' : ''}">${esc(x.estado)}</span></div>`).join('')}</div></section>` : ''}`;
}
async function guardarPlan() {
  if (sinRed() || st.busy) return;
  const bl = pdBloques(), W = semanasPlan({ bloques: bl }), u = pd.u, falla = t => { pd.err = t; render(); };
  if (planActivo(u)) return falla('Ya hay un plan activo. Déjalo antes de crear otro.');
  let nombre;
  if (pd.tipo === 'Marca') {
    if (!pd.ex || !(pd.meta > 0)) return falla('Elige el ejercicio y la marca que quieres conseguir.');
    if (pd.v0 > 0 && pd.meta <= pd.v0) return falla('La meta tiene que ser mayor que tu RM actual.');
    nombre = `${pd.ex} ${num1(pd.meta)} kg`;
  } else if (pd.tipo === 'Rango') {
    if (!pd.mus || pd.rango == null || pd.rango <= rangoMusculo(u, pd.mus)) return falla('Elige un rango por encima del actual.');
    nombre = `${pd.mus} a ${R[pd.rango].n}`;
  } else nombre = `${objDe(pd.gobj).n} · ${W} semanas`;
  const id = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  const ini = new Date(hoy0()), fin = new Date(hoy0() + W * 7 * DAY - DAY);
  st.busy = true; pd.err = ''; render();
  try {
    ok(await sb.from('plan').insert({ id_plan: id, nombre: nombre.slice(0, 80), tipo_meta: pd.tipo, valor_inicial: pd.tipo === 'Marca' && pd.v0 > 0 ? pd.v0 : null, valor_meta: pd.tipo === 'Marca' ? pd.meta : null, fecha_inicio: ymd(ini), fecha_fin: ymd(fin), dias_semana: pd.dias, modelo: pd.tipo === 'General' ? 'Bloques' : pd.modelo, estado: 'Activo', id_usuario: u }));
    try {
      if (u !== YO) ok(await sb.from('planifica').insert({ id_plan: id, id_usuario: YO }));
      ok(await sb.from('bloque').insert(bl.map((b, i) => ({ id_plan: id, n_bloque: i + 1, fase: b.fase, semanas: b.sem, id_objetivo: b.obj }))));
      if (pd.tipo === 'Marca') ok(await sb.from('apunta_a').insert({ id_plan: id, id_ejercicio: EX[pd.ex].id }));
      if (pd.tipo === 'Rango') { ok(await sb.from('mejora').insert({ id_plan: id, id_musculo: MUSID[pd.mus] })); ok(await sb.from('aspira_a').insert({ id_plan: id, id_rango: R[pd.rango].id })); }
    } catch (e) { await sb.from('plan').delete().eq('id_plan', id); throw e; }
    await cargarPlanes();
    st.busy = false; pd = null; vibrar('record'); toast(u === YO ? 'Plan creado. ¡A por ello!' : 'Plan asignado'); render(); $('scr').scrollTop = 0;
  } catch (e) {
    console.warn(e); st.busy = false;
    falla(e && e.code === '23505' ? 'Ya hay un plan activo. Déjalo antes de crear otro.' : 'No se pudo guardar el plan. Inténtalo otra vez.');
  }
}
async function cerrarPlan(estado) {
  const p = planActivo(st.planU || YO); if (!p || sinRed()) return;
  const { error } = await sb.from('plan').update({ estado }).eq('id_plan', p.id);
  if (error) { toast('No se pudo guardar.'); return; }
  p.estado = estado; toast(estado === 'Cumplido' ? '¡Enhorabuena! Plan cumplido' : estado === 'Cancelado' ? 'Has dejado el plan' : 'Plan cerrado'); if (estado === 'Cumplido') vibrar('rango'); render();
}
function panelPlanPorque() {
  return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">La ciencia detrás</div><h2 id="pt" style="margin:2px 0 12px">Periodización por bloques</h2>
   <p class="small" style="line-height:1.5;margin:0 0 8px">Entrenar siempre igual deja de funcionar. <b>Periodizar</b> es ordenar el entrenamiento en el tiempo para llegar al máximo en una fecha. Los programas periodizados consiguen más fuerza que los no periodizados.</p>
   <p class="small" style="line-height:1.5;margin:0 0 8px">Cada <b>bloque</b> (mesociclo) dura 3–6 semanas y se centra en una cualidad: <b>acumulación</b> (hipertrofia, más volumen), <b>intensificación</b> (fuerza, más carga) y <b>realización</b> (pico con pocas repeticiones). La última semana de cada bloque es de <b>descarga</b>: menos series y menos peso para recuperarte y asimilar el trabajo.</p>
   <p class="small" style="line-height:1.5;margin:0 0 8px">En el modelo <b>ondulante</b> el objetivo cambia de una sesión a otra dentro de la misma semana. Los dos funcionan; el de bloques es más fácil de seguir.</p>
   <p class="small mut" style="margin:0 0 14px">Fuentes: Issurin (2010). New horizons for the methodology and physiology of training periodization. Sports Med, 40(3), 189-206 · Rhea y Alderman (2004). A meta-analysis of periodized versus nonperiodized strength and power training programs. Res Q Exerc Sport, 75(4), 413-422 · Williams y col. (2017). Comparison of periodized and non-periodized resistance training on maximal strength: a meta-analysis. Sports Med, 47(10), 2083-2100.</p>
   <button class="btn full" type="button" data-cerrarpanel>Entendido</button></div>`;
}

let ed = null;
const ICO_PAPELERA = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3 5h14M8 5V3h4v2M5 5l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter"/></svg>';
function abrirSesion(id) {
  const s = S.find(x => x.id === id && x.u === YO && !x.pend); if (!s) return;
  const items = [];
  s.series.forEach(x => { let it = items[items.length - 1]; if (!it || it.ex !== x.ex) items.push(it = { ex: x.ex, sets: [] }); it.sets.push({ id: x.id, w: x.w, r: x.r, tipo: x.tipo, rpe: x.rpe, w0: x.w, r0: x.r, del: false }); });
  ed = { id, items, abierta: null }; st.sheet = 'sesion'; render();
}
const edCambios = () => !!ed && ed.items.some(it => it.sets.some(x => x.del || x.w !== x.w0 || x.r !== x.r0));
function marcaCambio() { const b = document.querySelector('[data-edguardar]'); if (b) b.disabled = !edCambios(); }
// mejor 1RM estimado del ejercicio en mis OTRAS sesiones: para marcar en rojo un peso que no cuadra
function mejorFuera(ex, id) { let b = 0; S.forEach(s => { if (s.u !== YO || s.id === id) return; s.series.forEach(x => { if (x.ex === ex && x.tipo === 'E') b = Math.max(b, e1(x.w, x.r)); }); }); return b; }
function vSesion() {
  const s = S.find(x => x.id === (ed && ed.id));
  if (!s || !ed) return `<button class="back" type="button" data-close>← Volver</button><div class="empty">Esta sesión ya no existe.</div>`;
  const vivas = ed.items.reduce((n, it) => n + it.sets.filter(x => !x.del).length, 0);
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 4px">${esc(s.n)}</h1>
  <p class="small mut" style="margin:0 0 12px">${esc(fdate(s.t))} · ${esc(objDe(s.obj).n)} · ${s.dur} min · ${fmt(vol(s))} kg</p>
  ${ed.items.map((it, i) => { const mejor = mejorFuera(it.ex, s.id), paso = String(pasoPeso(it.ex)).replace('.', ','); return `<section class="card cut edses"><h2 style="margin:0 0 6px">${esc(it.ex)}</h2>
   ${it.sets.map((x, j) => { const k = i + ':' + j, raro = x.tipo === 'E' && mejor > 0 && e1(x.w, x.r) > mejor * 1.5;
     if (ed.abierta === k && !x.del) return `<div class="edrow abierta"><b>${j + 1}</b>
      <div class="ajuste"><button class="aj" type="button" data-edaj="${i}:${j}:-1" aria-label="Bajar ${paso} kg">‹</button><input class="num" type="number" inputmode="decimal" step="${pasoPeso(it.ex)}" min="0" data-ew="${k}" value="${x.w}" aria-label="Kilos serie ${j + 1}"><button class="aj" type="button" data-edaj="${i}:${j}:1" aria-label="Subir ${paso} kg">›</button></div>
      <input class="num" type="number" inputmode="numeric" min="1" data-er="${k}" value="${x.r}" aria-label="Repeticiones serie ${j + 1}">
      <button class="chk" type="button" data-edser="${k}" aria-label="Listo">✓</button></div>`;
     return `<div class="edrow${x.del ? ' quitada' : ''}${raro && !x.del ? ' raro' : ''}"><b>${j + 1}</b>
      <span class="edval">${x.del ? '<s>' : ''}${kg(x.w)} × ${x.r}${x.del ? '</s>' : ''}${x.tipo === 'C' ? ' <span class="tag">CAL</span>' : ''}${x.w !== x.w0 || x.r !== x.r0 ? ' <span class="tag" style="color:var(--oro)">corregida</span>' : ''}${raro && !x.del ? `<span class="small" style="display:block;color:#FF9E9E">Muy por encima de tu mejor marca (${kg(Math.round(mejor))} de 1RM)</span>` : ''}</span>
      <span class="small mut">${x.rpe ? 'RPE ' + x.rpe : ''}</span>
      ${x.del ? `<button class="btn sm ghost" type="button" data-borser="${k}">Recuperar</button>` : `<button class="ic" type="button" data-edser="${k}" aria-label="Corregir serie ${j + 1}">✎</button><button class="ic rojo" type="button" data-borser="${k}" aria-label="Quitar serie ${j + 1}">✕</button>`}</div>`; }).join('')}</section>`; }).join('')}
  <button class="btn pri full" type="button" data-edguardar ${edCambios() ? '' : 'disabled'} style="margin-top:4px">${st.busy ? 'Guardando…' : 'Guardar cambios'}</button>
  <p class="small mut" style="margin:8px 0 12px;text-align:center">${vivas ? 'Al guardar se recalculan tus récords, rangos y volumen.' : 'Has quitado todas las series: al guardar se borra la sesión.'}</p>
  <button class="btn ghost full" type="button" data-edborrar style="color:var(--rojo);border-color:#5A2A2A">Borrar sesión</button>`;
}
function vPregunta() {
  const p = st.pregunta;
  return `<div class="celeb" role="alertdialog" aria-modal="true" aria-label="${esc(p.t)}"><div class="eyebrow" style="color:var(--rojo)">Atención</div><div class="bigrank" style="font-size:34px">${esc(p.t)}</div>
  <p class="mut" style="margin:0">${p.d}</p>
  <button class="btn full" type="button" data-preg="no">${esc(p.no || 'Cancelar')}</button><button class="btn pri full" type="button" data-preg="si" style="background:var(--rojo);border-color:var(--rojo)">${esc(p.si)}</button></div>`;
}
async function guardarSesionEditada() {
  if (!edCambios() || st.busy || sinRed()) return;
  const todas = ed.items.flatMap(it => it.sets);
  if (todas.every(x => x.del)) { preguntaBorrarSesion(); return; }
  st.busy = true; render();
  try {
    const borrar = todas.filter(x => x.del).map(x => x.id);
    if (borrar.length) ok(await sb.from('serie').delete().in('id_serie', borrar));
    for (const x of todas.filter(x => !x.del && (x.w !== x.w0 || x.r !== x.r0)))
      ok(await sb.from('serie').update({ peso_kg: x.w, repeticiones: x.r }).eq('id_serie', x.id));
    await cargarUsuario();
    const id = ed.id; ed = null; st.busy = false; abrirSesion(id);
    toast('Sesión corregida · récords y rangos recalculados');
  } catch (e) { console.error(e); st.busy = false; render(); toast('No se pudo guardar. Revisa la conexión.'); }
}
function preguntaBorrarSesion() {
  const s = S.find(x => x.id === (ed && ed.id)); if (!s) return;
  const n = s.series.length, c = COM.filter(x => x.id_sesion === s.id).length;
  st.pregunta = { t: '¿Borrar esta sesión?', d: `Se ${n === 1 ? 'borra su serie' : `borran sus ${n} series`}${s.likes.size ? (s.likes.size === 1 ? ', su «me gusta»' : `, sus ${s.likes.size} «me gusta»`) : ''}${c ? ` y ${c} ${c === 1 ? 'comentario' : 'comentarios'}` : ''}. Tus récords, rangos y volumen se recalculan sin ella. No se puede deshacer.`, si: 'Borrar sesión', fn: async () => {
    if (sinRed()) { render(); return; }
    st.busy = true; render();
    const { error } = await sb.from('sesion').delete().eq('id_sesion', s.id);
    st.busy = false;
    if (error) { render(); toast('No se pudo borrar. Revisa la conexión.'); return; }
    ed = null; st.sheet = null; await cargarUsuario(); render(); toast('Sesión borrada');
  } };
  render();
}
function preguntaBorrarPlantilla(id) {
  const p = [...MINE, ...ASIG].find(x => x.id === id); if (!p) return;
  const veces = S.filter(s => s.u === YO && s.pl === id).length;
  st.pregunta = { t: `¿Borrar «${p.n}»?`, d: p.al ? `Tu alumno dejará de verla. Las sesiones que ya hizo con ella se quedan en su historial.` : veces ? `Ya no aparecerá en tus plantillas. ${veces === 1 ? 'La <b>sesión</b> que hiciste con ella se queda' : `Las <b>${veces} sesiones</b> que hiciste con ella se quedan`} en tu historial, con tus récords y rangos.` : 'Ya no aparecerá en tus plantillas.', si: 'Borrar', fn: async () => {
    if (sinRed()) { render(); return; }
    let { error } = await sb.from('plantilla').delete().eq('id_plantilla', id);
    if (error && error.code === '23503') ({ error } = await sb.from('plantilla').update({ archivada: true }).eq('id_plantilla', id)); // tiene sesiones: se archiva
    if (error) { render(); toast('No se pudo borrar. Revisa la conexión.'); return; }
    await recargarPlantillas();
    if (st.sheet === 'crear') { if (draft && draft.al) { st.alu = draft.al; st.sheet = 'alumno'; } else st.sheet = null; draft = null; }
    render(); toast('Plantilla borrada');
  } };
  render();
}

/* REGISTRO */
/* calendario de calor: cada día se colorea según el volumen movido, relativo a tu mejor día */
const DIAS_SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function rachaSemanas(mias) { // semanas seguidas (de lunes a domingo) con 3 o más sesiones, contando hacia atrás
  const lunes = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  const por = {}; mias.forEach(s => { const k = lunes(s.t); por[k] = (por[k] || 0) + 1; });
  let k = lunes(Date.now()), n = 0;
  if ((por[k] || 0) < 3) k = lunes(k - DAY);
  while ((por[k] || 0) >= 3) { n++; k = lunes(k - DAY); }
  return n;
}
function vCalendario(mias) {
  const hoy = new Date(), base = new Date(hoy.getFullYear(), hoy.getMonth() + (st.calMes || 0), 1);
  const y = base.getFullYear(), m = base.getMonth(), nd = new Date(y, m + 1, 0).getDate(), hueco = (base.getDay() + 6) % 7;
  const porDia = {}; mias.forEach(s => { const k = ymd(new Date(s.t)); (porDia[k] = porDia[k] || []).push(s); });
  const volDia = k => (porDia[k] || []).reduce((a, s) => a + vol(s), 0);
  const max = Math.max(1, ...Object.keys(porDia).map(volDia));
  const nivel = k => { if (!porDia[k]) return 0; const f = volDia(k) / max; return f <= .25 ? 1 : f <= .5 ? 2 : f <= .75 ? 3 : 4; };
  const delMes = Object.keys(porDia).filter(k => k.startsWith(`${y}-${pad(m + 1)}-`)).sort();
  if (!st.calDia || !st.calDia.startsWith(`${y}-${pad(m + 1)}-`)) st.calDia = porDia[ymd(hoy)] && !st.calMes ? ymd(hoy) : delMes[delMes.length - 1] || null;
  const celdas = [];
  for (let i = 0; i < hueco; i++) celdas.push('<span></span>');
  for (let d = 1; d <= nd; d++) {
    const k = `${y}-${pad(m + 1)}-${pad(d)}`, n = nivel(k), ss = porDia[k], fut = new Date(y, m, d) > hoy;
    celdas.push(`<button type="button" class="dia c${n}${k === st.calDia ? ' sel' : ''}${k === ymd(hoy) ? ' hoy' : ''}" data-caldia="${k}" ${fut ? 'disabled' : ''} aria-pressed="${k === st.calDia}" aria-label="${d} de ${MESES[m]}${ss ? ', ' + esc(ss.map(s => s.n).join(' y ')) : ', descanso'}">${d}</button>`);
  }
  const sel = st.calDia, ss = sel && porDia[sel], fd = sel ? new Date(sel + 'T12:00') : null;
  const racha = rachaSemanas(mias);
  return `<section class="card cut cal"><div class="row between" style="align-items:center"><button class="btn sm ghost" type="button" data-calmes="-1" aria-label="Mes anterior">‹</button><h2 style="margin:0">${MESES[m]} ${y}</h2><button class="btn sm ghost" type="button" data-calmes="1" aria-label="Mes siguiente" ${st.calMes ? '' : 'disabled'}>›</button></div>
  <div class="calsem" aria-hidden="true"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
  <div class="calgrid">${celdas.join('')}</div>
  <div class="calley" aria-hidden="true">Menos<i class="c0"></i><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>Más</div>
  ${fd ? `<div class="caldet"><div class="eyebrow">${DIAS_SEM[fd.getDay()]} ${fd.getDate()} de ${MESES[fd.getMonth()]}</div>${ss ? ss.map(s => s.pend ? `<b>${esc(s.n)} · ${fmt(vol(s))} kg</b>` : `<button class="calses" type="button" data-verses="${s.id}">${esc(s.n)} · ${fmt(vol(s))} kg <span aria-hidden="true">›</span></button>`).join('') : '<b>Día de descanso</b>'}</div>` : ''}
  <div class="grid2" style="margin-top:10px"><div class="stat"><b style="color:var(--lima)">${delMes.length}</b><span>días entrenados este mes</span></div><div class="stat"><b style="color:var(--lima)">${racha} sem.</b><span>seguidas con 3 o más sesiones</span></div></div></section>`;
}
function vRegistro() {
  const mias = S.filter(s => s.u === YO).sort((a, b) => b.t - a.t);
  if (!mias.length) return `<div class="top"><div><div class="eyebrow">Registro</div><h1>Tu progreso</h1></div></div>${vacio('sesiones', 'Aún no has entrenado', 'Cuando termines tu primera sesión, aquí verás tu calendario, tu volumen semanal y tu progreso.', '<button class="btn sm pri" type="button" data-go="entrenar">Empezar sesión</button>')}`;
  const hoy = now0();
  const wk = []; for (let i = 5; i >= 0; i--) { const a = hoy - (i + 1) * 7 * DAY, b = hoy - i * 7 * DAY; wk.push(mias.filter(s => s.t > a && s.t <= b).reduce((x, s) => x + vol(s), 0)); }
  const mx = Math.max(...wk, 1);
  const done = [...new Set(mias.flatMap(s => s.series.map(x => x.ex)))].sort();
  if (!st.prog || !done.includes(st.prog)) st.prog = done.includes('Press banca') ? 'Press banca' : done[0];
  const hist = []; [...mias].reverse().forEach(s => { let b = 0, bs = null; s.series.forEach(x => { if (x.ex === st.prog && x.tipo === 'E' && e1(x.w, x.r) > b) { b = e1(x.w, x.r); bs = x; } }); if (b) hist.push([s.t, b, bs.w, bs.r]); });
  if (comNoLeidos().length) setTimeout(marcarLeidos);
  return `<div class="top"><div><div class="eyebrow">Registro</div><h1>Tu progreso</h1></div><span class="eyebrow">${mias.length} sesiones</span></div>
  ${vComentariosRecibidos()}
  ${vCalendario(mias)}
  <section class="card cut"><h2>Volumen por semana</h2><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;align-items:end;height:130px">
  ${wk.map((v, i) => `<div style="display:flex;flex-direction:column;justify-content:flex-end;height:100%;gap:4px"><span class="small" style="text-align:center">${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}t</span><div style="height:${Math.max(3, v / mx * 90)}%;background:${i === 5 ? 'var(--lima)' : 'var(--verde)'};clip-path:polygon(0 8px,100% 0,100% 100%,0 100%)"></div></div>`).join('')}</div>
  <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:4px">${wk.map((_, i) => `<span class="eyebrow" style="text-align:center">${i === 5 ? 'Esta' : '-' + (5 - i)}</span>`).join('')}</div></section>
  <section class="card"><h2>Progreso</h2><select class="sel" id="prog" aria-label="Ejercicio" style="width:100%;margin-bottom:8px">${done.map(n => `<option ${n === st.prog ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>${chart(hist)}<p class="small mut" style="margin:6px 0 0">1RM estimado con la fórmula de Epley.</p></section>
  <section class="card"><h2>Historial</h2><p class="small mut" style="margin:-4px 0 6px">Toca una sesión para verla o corregirla.</p><div class="list">${mias.slice(0, 30).map(s => `<div class="item${s.pend ? '' : ' abre'}"${s.pend ? '' : ` role="button" tabindex="0" data-verses="${s.id}" aria-label="Ver o corregir ${esc(s.n)} del ${esc(fdate(s.t))}"`}><span class="grow"><h3>${esc(s.n)}${esTest(s) ? ' <span class="tag objtag">Test</span>' : ''}</h3><span class="small mut">${esc(fdate(s.t))} · ${esc(objDe(s.obj).n)} · ${s.dur} min · ${fmt(vol(s))} kg</span>${(() => { const cs = COM.filter(c => c.id_sesion === s.id); return cs.length ? cs.map(c => `<span class="small" style="display:block;margin-top:4px;border-left:2px solid var(--lima);padding-left:8px;white-space:pre-wrap"><b>${esc(c.autor)}:</b> ${esc(c.texto)}</span>`).join('') : ''; })()}</span>${s.pend ? '<span class="tag" style="color:var(--oro)">Por subir</span>' : `${s.likes.size ? `<button class="likers" type="button" data-quien="${s.id}" aria-label="Ver a quién le gusta: ${s.likes.size}">▲ ${s.likes.size}</button>` : '<span class="small mut">▲ 0</span>'}<span class="chev" aria-hidden="true">›</span>`}</div>`).join('')}</div></section>`;
}

/* AMIGOS */
const fa = { q: '', res: [], buscando: false };
function vAmigos() {
  const fr = U.slice(1);
  const n = entrantes().length;
  const head = `<div class="top"><div><div class="eyebrow">${fr.length} ${fr.length === 1 ? 'amigo' : 'amigos'}</div><h1>Amigos</h1></div></div>
  <div class="seg" role="group" aria-label="Vista"><button type="button" data-feed="act" aria-pressed="${st.feed === 'act'}">Actividad</button><button type="button" data-feed="rank" aria-pressed="${st.feed === 'rank'}">Ranking</button><button type="button" data-feed="gest" aria-pressed="${st.feed === 'gest'}">Gestionar${n ? `<span class="badge">${n}</span>` : ''}</button>${ME.es_entrenador ? `<button type="button" data-feed="alu" aria-pressed="${st.feed === 'alu'}">Alumnos</button>` : ''}</div>`;
  if (st.feed === 'gest') return head + vGestion();
  if (st.feed === 'alu') return head + vAlumnos();
  if (st.feed === 'act') {
    const feed = S.filter(s => s.u !== YO && s.t > Date.now() - 14 * DAY).sort((a, b) => b.t - a.t).slice(0, 25);
    if (!feed.length) return head + (fr.length ? vacio('amigos', 'Todo tranquilo por aquí', 'Tus amigos no han entrenado en los últimos 14 días.') : vacio('amigos', 'Entrenar solo cuesta más', 'Añade amigos para ver sus sesiones y competir con ellos.', '<button class="btn sm pri" type="button" data-feed="gest">Buscar amigos</button>'));
    return head + feed.map(s => {
      const u = UID[s.u]; const top = s.series.filter(x => x.tipo === 'E').reduce((a, x) => !a || e1(x.w, x.r) > e1(a.w, a.r) ? x : a, null);
      return `<section class="card cut"><div class="row"><span class="av" style="background:${u.c}">${esc(u.n[0])}</span><span class="grow" style="flex:1"><h3>${esc(u.n)}</h3><span class="small mut">${esc(fdate(s.t))} · ${esc(s.n)}</span></span></div>
     <div class="grid2" style="margin:10px 0"><div class="stat"><b>${fmt(vol(s))}</b><span>kg movidos</span></div><div class="stat"><b>${s.dur}</b><span>minutos</span></div></div>
     ${top ? `<p class="small" style="margin:0 0 10px">Mejor serie: <b>${esc(top.ex)}</b> · ${kg(top.w)} × ${top.r}</p>` : ''}
     <div class="row"><button class="like" type="button" data-like="${s.id}" aria-pressed="${s.likes.has(YO)}" aria-label="Me gusta">▲ ${s.likes.size}</button><button class="btn sm ghost" type="button" data-map="${u.id}">Ver su mapa</button></div></section>`;
    }).join('');
  }
  const allU = U.map(u => ({ u, v: S.filter(s => s.u === u.id && s.t > Date.now() - 7 * DAY).reduce((a, s) => a + vol(s), 0), r: ranks(u.id) }));
  const sorted = allU.sort((a, b) => st.rankBy === 'vol' ? b.v - a.v : (b.r.glob - a.r.glob) || (Object.values(b.r.mus).reduce((x, y) => x + y, 0) - Object.values(a.r.mus).reduce((x, y) => x + y, 0)));
  return head + `<div class="seg" role="group" aria-label="Ordenar ranking"><button type="button" data-rby="vol" aria-pressed="${st.rankBy === 'vol'}">Volumen semana</button><button type="button" data-rby="niv" aria-pressed="${st.rankBy === 'niv'}">Nivel</button></div>
  <section class="card"><div class="list">${sorted.map((x, i) => `<button class="item" type="button" data-map="${x.u.id}"><span class="pos">${i + 1}</span><span class="av" style="background:${x.u.c}">${esc(x.u.n[0])}</span><span class="grow"><h3>${x.u.id === YO ? 'Tú' : esc(x.u.n)}</h3><span class="small mut">${fmt(x.v)} kg esta semana</span></span>${rk(x.r.glob)}</button>`).join('')}</div></section>
  ${fr.length ? '' : vacio('amigos', 'Sin rivales todavía', 'Añade amigos para competir con ellos en el ranking.', '<button class="btn sm pri" type="button" data-feed="gest">Buscar amigos</button>')}`;
}
function relacion(id) { return AM.find(a => (a.id_usuario === YO && a.id_amigo === id) || (a.id_amigo === YO && a.id_usuario === id)); }
function vGestion() {
  const inc = entrantes(), sal = AM.filter(a => a.estado === 'pendiente' && a.id_usuario === YO);
  const nom = id => esc((st.nombres[id] || {}).nombre || 'Usuario');
  return `<section class="card cut"><h2>Buscar personas</h2>
  <input class="txt" id="qa" type="search" placeholder="Escribe un nombre" value="${esc(fa.q)}" aria-label="Buscar personas por nombre" autocomplete="off">
  <div class="list" style="margin-top:6px">${fa.q.trim().length < 2 ? '<p class="small mut" style="margin:8px 0 0">Escribe al menos 2 letras.</p>' : fa.buscando ? '<p class="small mut" style="margin:8px 0 0">Buscando…</p>' : fa.res.length ? fa.res.map(u => {
    const rel = relacion(u.id_usuario);
    const acc = !rel ? `<button class="btn sm pri" type="button" data-pedir="${u.id_usuario}">Añadir</button>` : rel.estado === 'aceptada' ? '<span class="small mut">Amigos</span>' : rel.id_usuario === YO ? '<span class="small mut">Enviada</span>' : `<button class="btn sm pri" type="button" data-aceptar="${u.id_usuario}">Aceptar</button>`;
    return `<div class="item"><span class="av" style="background:var(--s3);color:var(--ink)">${esc(u.nombre[0])}</span><span class="grow"><h3>${esc(u.nombre)}</h3></span>${acc}</div>`;
  }).join('') : '<p class="small mut" style="margin:8px 0 0">No hay nadie con ese nombre.</p>'}</div></section>
  ${inc.length ? `<section class="card"><h2>Solicitudes recibidas</h2><div class="list">${inc.map(a => `<div class="item"><span class="grow"><h3>${nom(a.id_usuario)}</h3><span class="small mut">Quiere ser tu amigo</span></span><button class="btn sm pri" type="button" data-aceptar="${a.id_usuario}">Aceptar</button><button class="btn sm" type="button" data-quitar="${a.id_usuario}">Rechazar</button></div>`).join('')}</div></section>` : ''}
  ${sal.length ? `<section class="card"><h2>Solicitudes enviadas</h2><div class="list">${sal.map(a => `<div class="item"><span class="grow"><h3>${nom(a.id_amigo)}</h3><span class="small mut">Pendiente</span></span><button class="btn sm" type="button" data-quitar="${a.id_amigo}">Cancelar</button></div>`).join('')}</div></section>` : ''}
  <section class="card"><h2>Tus amigos</h2>${U.length > 1 ? `<div class="list">${U.slice(1).map(u => `<div class="item"><span class="av" style="background:${u.c}">${esc(u.n[0])}</span><span class="grow"><h3>${esc(u.n)}</h3></span><button class="btn sm ghost" type="button" data-map="${u.id}">Mapa</button><button class="btn sm ghost" type="button" data-quitar="${u.id}" aria-label="Quitar a ${esc(u.n)}">✕</button></div>`).join('')}</div>` : '<div class="empty">Busca a tus amigos por su nombre y envíales una solicitud.</div>'}</section>`;
}
let faTimer = null;
function buscarAmigos() {
  clearTimeout(faTimer);
  if (fa.q.trim().length < 2) { fa.res = []; fa.buscando = false; return; }
  if (!navigator.onLine) { fa.res = []; fa.buscando = false; toast('Necesitas conexión para buscar amigos.'); return; }
  fa.buscando = true;
  faTimer = setTimeout(async () => {
    const q = fa.q; const { data, error } = await sb.rpc('buscar_usuarios', { texto: q });
    if (q !== fa.q) return; fa.buscando = false; fa.res = error ? [] : data; if (error) toast('No se pudo buscar.');
    if (st.tab === 'amigos' && st.feed === 'gest' && !st.sheet && !st.live) renderKeep('qa');
  }, 300);
}
async function amistad(accion, id) {
  if (sinRed()) return;
  try {
    if (accion === 'pedir') ok(await sb.from('es_amigo_de').insert({ id_usuario: YO, id_amigo: id }));
    if (accion === 'aceptar') ok(await sb.from('es_amigo_de').update({ estado: 'aceptada', fecha_alta: ymd(new Date()) }).eq('id_usuario', id).eq('id_amigo', YO));
    if (accion === 'quitar') ok(await sb.from('es_amigo_de').delete().or(`and(id_usuario.eq.${YO},id_amigo.eq.${id}),and(id_usuario.eq.${id},id_amigo.eq.${YO})`));
    await cargarUsuario();
    if (accion === 'aceptar') { await guardarLogros(); toast('¡Ahora sois amigos!'); }
    if (accion === 'pedir') toast('Solicitud enviada');
  } catch (e) { console.error(e); toast('No se pudo completar. Inténtalo otra vez.'); }
  render();
}

/* EXPORTAR MIS DATOS (derecho de acceso y portabilidad) */
async function exportarDatos(btn) {
  if (sinRed()) return;
  btn.disabled = true; btn.textContent = 'Preparando…';
  try {
    const perfil = (ok(await sb.rpc('mi_perfil')) || [])[0];
    const sesiones = await all(() => sb.from('sesion').select(SES_COLS).eq('id_usuario', YO).order('id_sesion'));
    const ejercicios_propios = await all(() => sb.from('ejercicio').select('*').in('id_ejercicio', propios().map(e => e.id)));
    const comentarios_recibidos = ok(await sb.rpc('mis_comentarios')) || [], comentarios_escritos = await all(() => sb.from('comentario').select('*').eq('id_usuario', YO));
    const vinculos_entrenador = VIN;
    const pesos = {}; (ok(await sb.rpc('mis_pesos')) || []).forEach(p => pesos[p.id_sesion] = p);
    sesiones.forEach(s => { s.peso_corporal_kg = pesos[s.id_sesion]?.peso_corporal_kg ?? null; s.volumen_total_kg = pesos[s.id_sesion]?.volumen_total_kg ?? null; });
    const ids = sesiones.map(s => s.id_sesion), series = [];
    for (const c of chunk(ids, 150)) series.push(...await all(() => sb.from('serie').select('*').in('id_sesion', c)));
    const plantillas = await all(() => sb.from('plantilla').select('*').eq('id_usuario', YO));
    const incl = plantillas.length ? await all(() => sb.from('incluye').select('*').in('id_plantilla', plantillas.map(p => p.id_plantilla))) : [];
    const [amistades, megusta, logros, marcas, marcasMusculo] = await Promise.all([
      all(() => sb.from('es_amigo_de').select('*')), all(() => sb.from('le_gusta').select('*').eq('id_usuario', YO)),
      all(() => sb.from('obtiene').select('*').eq('id_usuario', YO)), all(() => sb.from('logra').select('*').eq('id_usuario', YO)),
      all(() => sb.from('alcanza').select('*').eq('id_usuario', YO))]);
    const { data: { user } } = await sb.auth.getUser();
    const datos = { exportado: new Date().toISOString(), app: 'VYNT', cuenta: { correo: user?.email, creada: user?.created_at }, perfil,
      comentarios_recibidos, comentarios_escritos, vinculos_entrenador,
      ejercicios_propios: ejercicios_propios.map(e => ({ ...e, musculo_principal: EXID[e.id_ejercicio]?.p, musculos_secundarios: EXID[e.id_ejercicio]?.s })),
      plantillas: plantillas.map(p => ({ ...p, ejercicios: incl.filter(i => i.id_plantilla === p.id_plantilla).map(i => ({ ...i, ejercicio: EXID[i.id_ejercicio]?.n })) })),
      sesiones: sesiones.map(s => ({ ...s, series: series.filter(x => x.id_sesion === s.id_sesion).map(x => ({ ...x, ejercicio: EXID[x.id_ejercicio]?.n })) })),
      amistades, me_gusta_dados: megusta, logros: logros.map(l => ({ ...l, logro: LOGROS.find(x => x.id === l.id_logro)?.n })),
      mejores_marcas: marcas.map(m => ({ ...m, ejercicio: EXID[m.id_ejercicio]?.n })), marcas_por_musculo: marcasMusculo,
      planes: PLANES.filter(p => p.u === YO).map(p => ({ nombre: p.n, tipo_meta: p.tipo, valor_inicial: p.v0, valor_meta: p.meta, ejercicio: p.ex, musculo: p.mus, rango_meta: p.rango != null ? R[p.rango]?.n : null, fecha_inicio: p.ini, fecha_fin: p.fin, dias_semana: p.dias, modelo: p.modelo, estado: p.estado, creado_por_entrenador: !!p.ent, bloques: p.bloques.map((b, i) => ({ n: i + 1, fase: b.fase, semanas: b.sem, objetivo: objDe(b.obj).n })) })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `vynt-mis-datos-${ymd(new Date())}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000); toast('Datos descargados');
  } catch (e) { console.error(e); toast('No se pudieron descargar los datos.'); }
  btn.disabled = false; btn.textContent = 'Descargar mis datos';
}

/* PERFIL */
function vPerfil() {
  return `<button class="back" type="button" data-close>← Volver</button><h1 style="margin:6px 0 14px">Tu perfil</h1>
  <form id="fperfil" class="card cut" novalidate>
   <label class="fld"><span class="eyebrow">Nombre</span><input class="txt" name="nombre" required maxlength="40" value="${esc(ME.nombre)}"></label>
   <label class="fld"><span class="eyebrow">Género</span><select class="sel" name="genero" style="width:100%;min-height:44px">${['', 'Hombre', 'Mujer', 'Otro'].map(g => `<option value="${g}" ${ME.genero === g || (!ME.genero && !g) ? 'selected' : ''}>${g || 'Sin indicar'}</option>`).join('')}</select></label>
   <div class="fld"><span class="eyebrow">Mapa muscular</span><div class="seg" role="group" aria-label="Mapa muscular" style="margin:0">${['Hombre', 'Mujer'].map(v => `<button type="button" data-mapa="${v}" aria-pressed="${(st.mapaDraft || ME.mapa_muscular) === v}">${v}</button>`).join('')}</div></div>
   <div style="max-width:260px;margin:0 auto 12px">${body(() => '#18501A', { mapa: st.mapaDraft || ME.mapa_muscular, label: 'Vista previa del mapa' })}</div>
   <div class="fld"><span class="eyebrow">Sugerencias de entrenamiento</span>
    <label class="interr"><input type="checkbox" name="sug" ${ME.mostrar_sugerencias !== false ? 'checked' : ''}><span>Mostrar sugerencias de progresión y calentamiento</span></label>
    <label class="interr"><input type="checkbox" name="pauto" ${ME.progresion_automatica ? 'checked' : ''}><span>Aplicar la progresión automáticamente</span></label>
    <label class="interr"><input type="checkbox" name="cauto" ${ME.calentamiento_automatico ? 'checked' : ''}><span>Añadir el calentamiento automáticamente</span></label></div>
   ${'vibrate' in navigator ? `<div class="fld"><span class="eyebrow">En este móvil</span><label class="interr"><input type="checkbox" data-vibra ${lsGet(VIB_KEY) !== false ? 'checked' : ''}><span>Vibrar al marcar series, récords y subidas de rango</span></label></div>` : ''}
   <div class="grid2"><label class="fld"><span class="eyebrow">Peso corporal (kg)</span><input class="txt" name="peso" type="number" min="20" max="300" step="0.1" inputmode="decimal" value="${ME.peso_corporal_kg ?? ''}"></label>
   <label class="fld"><span class="eyebrow">Nacimiento</span><input class="txt" name="nac" type="date" value="${ME.fecha_nacimiento ?? ''}"></label></div>
   <p class="small mut" style="margin:0 0 10px">Tus rangos se ajustan a tu sexo, tu peso corporal y tu edad. Cada sesión guarda el peso que tenías ese día, así que actualiza tu peso cuando cambie. "Otro" y "Sin indicar" usan la tabla de hombre.</p>
   <p class="msg" id="pmsg"></p>
   <button class="btn pri full" type="submit">Guardar</button></form>
  ${vEntrenadorPerfil()}
  ${vInformeCard()}
  <section class="card cut"><h2>Seguridad</h2>
   <form id="fclave" novalidate><label class="fld"><span class="eyebrow">Nueva contraseña</span><span class="passw"><input class="txt" name="pass" type="password" autocomplete="new-password" minlength="8"><button type="button" class="verpass" data-verpass aria-label="Mostrar contraseña">Ver</button></span></label>${medidor('fz2')}
   <p class="msg" id="cmsg"></p><button class="btn full" type="submit">Cambiar contraseña</button></form>
   <button class="btn ghost full" type="button" data-salirtodo style="margin-top:8px">Cerrar sesión en todos los dispositivos</button></section>
  <section class="card cut"><h2>Privacidad</h2>
   <p class="small mut" style="margin:0 0 10px">${ME.fecha_consentimiento ? `Diste tu consentimiento el ${esc(new Date(ME.fecha_consentimiento).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }))}.` : 'Aún no has dado tu consentimiento.'} Tus amigos solo ven tu nombre, tus sesiones y tus rangos: nunca tu correo, tu peso ni tu fecha de nacimiento.</p>
   <a class="btn full" href="privacidad" target="_blank" rel="noopener" style="margin-bottom:8px;text-align:center">Ver la política de privacidad</a>
   <button class="btn full" type="button" data-exportar style="margin-bottom:8px">Descargar mis datos</button>
   <button class="btn ghost full" type="button" data-borrarcuenta style="color:var(--rojo)">Borrar mi cuenta</button></section>
  <section class="card cut"><h2>Comparte VYNT</h2>
   <p class="small mut" style="margin:0 0 10px">Pásale la app a tus amigos para entrenar y competir juntos en el ranking.</p>
   <button class="btn pri full" type="button" data-compartirvynt style="margin-bottom:8px">Compartir VYNT</button>
   <a class="btn full" href="presentacion" target="_blank" rel="noopener" style="text-align:center">Ver la presentación</a></section>
  <button class="btn ghost full" type="button" data-onb style="margin-bottom:8px">Ver la guía de inicio</button>
  <button class="btn full" type="button" data-salir>Cerrar sesión</button>`;
}

// Comparte la página de presentación: menú del móvil (WhatsApp, Instagram…) o, si no lo hay, copia el enlace
const URL_PRESENTACION = 'https://vynt-fit.vercel.app/presentacion';
async function compartirVynt() {
  const datos = { title: 'VYNT', text: 'Entrena, sube de rango y compite conmigo en VYNT 💪', url: URL_PRESENTACION };
  if (navigator.share) { try { await navigator.share(datos); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(URL_PRESENTACION); toast('Enlace copiado: pégalo donde quieras'); }
  catch { prompt('Copia este enlace:', URL_PRESENTACION); }
}

/* BIENVENIDA (onboarding): datos, objetivo, experiencia, test de fuerza opcional y rutina recomendada */
const ONB_KEY = () => 'vynt_onb_' + YO, OBJ_KEY = () => 'vynt_obj_' + YO;
const TEST_EJ = ['Press banca', 'Sentadilla', 'Peso muerto', 'Dominadas'];
const EXPS = [
  ['p', 'Empiezo ahora', 'Menos de 6 meses entrenando con pesas', 'Cuerpo completo, 2–3 días por semana'],
  ['i', 'Intermedio', 'Entre 6 meses y 2 años', 'Torso y pierna, 3–4 días por semana'],
  ['a', 'Avanzado', 'Más de 2 años de forma constante', 'Rutina dividida por grupos, 4–6 días por semana']];
function recomendadas(oid, exp) { // ACSM (2009): frecuencia y organización según la experiencia
  const o = objDe(oid).n;
  const nombres = o === 'Salud y condición física' ? (exp === 'p' ? ['Iniciación en máquinas', 'Circuito salud'] : ['Circuito salud', 'Full body'])
    : o === 'Potencia' ? ['Potencia explosiva', exp === 'a' ? 'Torso' : 'Full body']
    : o === 'Resistencia muscular' ? ['Circuito salud', 'Core']
    : exp === 'p' ? ['Full body', 'Iniciación en máquinas'] : exp === 'i' ? ['Torso', 'Pierna'] : ['Push', 'Pull', 'Pierna'];
  return nombres.map(n => VYNT_PL.find(p => p.n === n)).filter(Boolean);
}
function debeVerBienvenida() { return !lsGet(ONB_KEY()) && !S.some(s => s.u === YO); }
function abrirBienvenida() { st.onb = { paso: 0, obj: (lsGet(OBJ_KEY()) || objDe().id), exp: null, test: {}, mapa: ME.mapa_muscular || (ME.genero === 'Mujer' ? 'Mujer' : 'Hombre') }; }
function cerrarBienvenida() { lsSet(ONB_KEY(), true); st.onb = null; st.tab = 'inicio'; render(); $('scr').scrollTop = 0; }
function testFila(n) { // 1RM estimado y rango de una fila del test
  const x = st.onb.test[n] || {}, e = EX[n]; if (!e) return null;
  const w = +x.w, r = +x.r;
  if (!(r >= 1 && r <= 10) || !(w > 0 || (corporal(e) && w >= 0 && x.w !== '' && x.w != null))) return null;
  const v = e1(w, r), aj = ajustar(v, e, ME.genero, +ME.peso_corporal_kg || null, edadEn(ME.fecha_nacimiento, Date.now()));
  return { v, o: rankOf(e, ME.genero, aj), txt: corporal(e) && !(w > 0) ? `${r} repeticiones con tu peso` : `1RM estimado <b style="color:var(--ink)">${kg(v)}</b>` };
}
function vOnb() {
  const o = st.onb, pasos = 5, barra = `<div class="onbbar" aria-hidden="true">${Array.from({ length: pasos }, (_, i) => `<i${i < o.paso ? ' class="on"' : ''}></i>`).join('')}</div>`;
  const pie = (sig, txt = 'Siguiente', extra = '') => `<div class="onbpie">${o.paso > 0 ? `<button class="btn" type="button" data-onbpaso="${o.paso - 1}">Atrás</button>` : ''}${extra}<button class="btn pri grow" type="button" ${sig}>${txt}</button></div>`;
  if (o.paso === 0) return `<div class="onb">
   <div class="onbmarca" aria-hidden="true">V</div>
   <h1>Bienvenido a VYNT${ME.nombre ? ', ' + esc(ME.nombre.split(' ')[0]) : ''}</h1>
   <p class="mut" style="margin:8px 0 18px">En un minuto dejamos la app preparada para ti.</p>
   <ol class="onbpuntos">
    <li><b>Registra tus series</b><span>Peso, repeticiones y esfuerzo. VYNT te propone la carga de cada día.</span></li>
    <li><b>Sube de rango</b><span>Cada ejercicio y cada músculo tiene un rango, ajustado a tu sexo, tu peso y tu edad.</span></li>
    <li><b>Compite con tus amigos</b><span>Mira sus sesiones, dales me gusta y compara vuestros rangos.</span></li></ol>
   ${pie('data-onbpaso="1"', 'Empezar', `<button class="btn ghost" type="button" data-onbsaltar>Saltar</button>`)}</div>`;
  if (o.paso === 1) return `<div class="onb">${barra}<div class="eyebrow">Paso 1 de 4</div><h1>Tus datos</h1>
   <p class="small mut" style="margin:6px 0 14px">Los rangos se calculan para una persona de referencia y se ajustan a tu sexo, tu peso y tu edad. Así compites en igualdad con cualquiera. Solo tú ves tu peso y tu fecha de nacimiento.</p>
   <form id="fonb" class="card cut" novalidate>
    <label class="fld"><span class="eyebrow">Género</span><select class="sel" name="genero" style="width:100%;min-height:44px">${['', 'Hombre', 'Mujer', 'Otro'].map(g => `<option value="${g}" ${(ME.genero || '') === g ? 'selected' : ''}>${g || 'Sin indicar'}</option>`).join('')}</select></label>
    <div class="grid2"><label class="fld"><span class="eyebrow">Peso corporal (kg)</span><input class="txt" name="peso" type="number" min="20" max="300" step="0.1" inputmode="decimal" value="${ME.peso_corporal_kg ?? ''}"></label>
    <label class="fld"><span class="eyebrow">Nacimiento</span><input class="txt" name="nac" type="date" value="${ME.fecha_nacimiento ?? ''}"></label></div>
    <div class="fld"><span class="eyebrow">Mapa muscular</span><div class="seg" role="group" aria-label="Mapa muscular" style="margin:0">${['Hombre', 'Mujer'].map(v => `<button type="button" data-onbmapa="${v}" aria-pressed="${o.mapa === v}">${v}</button>`).join('')}</div></div>
    <div style="max-width:200px;margin:0 auto">${body(() => '#18501A', { mapa: o.mapa, label: 'Vista previa del mapa' })}</div>
    <p class="msg" id="omsg"></p></form>
   ${pie('data-onbdatos')}</div>`;
  if (o.paso === 2) return `<div class="onb">${barra}<div class="eyebrow">Paso 2 de 4</div><h1>¿Qué buscas?</h1>
   <p class="small mut" style="margin:6px 0 14px">Elige tu objetivo principal. Define las repeticiones, la carga y los descansos que te propondrá VYNT, y lo puedes cambiar en cada sesión.</p>
   <div class="onbops" role="radiogroup" aria-label="Objetivo">${OBJ.map(x => `<button type="button" role="radio" class="onbop" data-onbobj="${x.id}" aria-checked="${x.id === o.obj}"><b>${esc(x.n)}</b><span>${esc(x.d)}</span><small>${x.rmin}–${x.rmax} reps · ${Math.round(x.pmin)}–${Math.round(x.pmax)} % 1RM · ${x.desc} s</small></button>`).join('')}</div>
   ${pie('data-onbpaso="3"')}</div>`;
  if (o.paso === 3) return `<div class="onb">${barra}<div class="eyebrow">Paso 3 de 4</div><h1>Tu experiencia</h1>
   <p class="small mut" style="margin:6px 0 14px">Con ella te recomendamos cuántos días entrenar y cómo repartir los músculos, según el ACSM.</p>
   <div class="onbops" role="radiogroup" aria-label="Experiencia">${EXPS.map(([k, t, d, f]) => `<button type="button" role="radio" class="onbop" data-onbexp="${k}" aria-checked="${o.exp === k}"><b>${t}</b><span>${d}</span><small>${f}</small></button>`).join('')}</div>
   ${pie(o.exp ? 'data-onbpaso="4"' : 'disabled')}</div>`;
  if (o.paso === 4) {
    const filas = TEST_EJ.filter(n => EX[n]).map(n => {
      const x = o.test[n] || {}, t = testFila(n), c = corporal(EX[n]);
      return `<div class="onbtest">${mini(n)}<div class="grow"><b>${esc(n)}</b>
       <div class="onbin"><label><span class="eyebrow">${c ? 'Lastre (kg)' : 'Peso (kg)'}</span><input class="txt" type="number" inputmode="decimal" min="0" max="500" step="0.5" data-onbw="${esc(n)}" value="${esc(x.w ?? '')}" placeholder="${c ? '0' : '—'}"></label>
       <label><span class="eyebrow">Reps</span><input class="txt" type="number" inputmode="numeric" min="1" max="10" step="1" data-onbr="${esc(n)}" value="${esc(x.r ?? '')}" placeholder="1–10"></label></div>
       <span class="small mut" data-onbres="${esc(n)}">${t ? `${t.txt} ${rk(t.o)}` : ''}</span></div></div>`;
    }).join('');
    const hay = TEST_EJ.some(n => testFila(n));
    return `<div class="onb">${barra}<div class="eyebrow">Paso 4 de 4 · opcional</div><h1>Test de fuerza</h1>
   <p class="small mut" style="margin:6px 0 10px">Si ya entrenas, apunta una serie que hayas hecho en las últimas 4 semanas, con buena técnica y <b>entre 1 y 10 repeticiones</b>. VYNT estima tu 1RM y empiezas con tus rangos reales. Rellena solo los que conozcas.</p>
   ${o.exp === 'p' ? '<div class="sugbox baja"><p class="small" style="margin:0">Si estás empezando, mejor sáltalo: tus rangos saldrán de tus primeras sesiones, sin buscar tu máximo.</p></div>' : ''}
   <button class="ayuda" type="button" data-porque="test" style="margin-bottom:10px">¿Por qué no hay que hacer un 1RM real?</button>
   <div class="card cut">${filas}</div><p class="msg" id="omsg"></p>
   ${pie(hay ? 'data-onbtest' : 'data-onbpaso="5"', hay ? 'Guardar y ver mis rangos' : 'Saltar este paso')}</div>`;
  }
  const recs = recomendadas(o.obj, o.exp), ob = objDe(o.obj), ex = EXPS.find(e => e[0] === o.exp) || EXPS[0];
  const r = ranks(YO), hechos = TEST_EJ.filter(n => r.ex[n]);
  return `<div class="onb">${barra}<div class="eyebrow">Todo listo</div><h1>Tu punto de partida</h1>
   ${hechos.length ? `<div style="max-width:230px;margin:10px auto 4px">${body(m => r.mus[m] > 0 || Object.keys(r.ex).some(n => EX[n].p === m) ? R[r.mus[m]].c : '#18221B', { label: 'Tus rangos por músculo' })}</div>
   <div class="list">${hechos.map(n => `<div class="item">${mini(n)}<span class="grow"><h3>${esc(n)}</h3><span class="small mut">${corporal(EX[n]) && !(r.ex[n].v > 0) ? 'Con tu peso corporal' : `1RM estimado ${kg(r.ex[n].v)}`}${r.ex[n].next ? ` · ${kg(r.ex[n].next)} más para subir` : ''}</span></span>${rk(r.ex[n].o)}</div>`).join('')}</div>
   <p class="small mut" style="margin:8px 0 14px">Repite el test cada 4–6 semanas con la plantilla “Test de fuerza inicial” para ver cuánto has mejorado.</p>`
      : `<p class="small mut" style="margin:6px 0 14px">Tus rangos aparecerán al terminar tu primera sesión.</p>`}
   <section class="card cut"><div class="eyebrow">Te recomendamos</div><h2 style="margin:2px 0 4px">${esc(ex[3])}</h2>
   <p class="small mut" style="margin:0 0 10px">Objetivo: <b style="color:var(--ink)">${esc(ob.n)}</b> · ${ob.s} series de ${ob.rmin}–${ob.rmax} repeticiones con ${ob.desc} s de descanso. <button class="ayuda" type="button" data-porque="frecuencia">¿Por qué?</button></p>
   <div class="list">${recs.map(p => `<button class="item" type="button" data-onbempezar="${p.id}"><span class="grow"><h3>${esc(p.n)}</h3><span class="small mut">${p.e.length} ejercicios · ${esc(p.e.slice(0, 3).map(x => x.n).join(', '))}…</span></span><b style="color:var(--lima)">Empezar ›</b></button>`).join('')}</div></section>
   <button class="btn full" type="button" data-onbfin>Ir al inicio</button></div>`;
}
async function guardarTest(btn) {
  const filas = TEST_EJ.map(n => [n, testFila(n), st.onb.test[n]]).filter(x => x[1]);
  if (!filas.length || sinRed()) return;
  btn.disabled = true; btn.textContent = 'Guardando…';
  try {
    const t0 = new Date(), oid = st.onb.obj, nombre = 'Test de fuerza inicial';
    const pl = ok(await sb.from('plantilla').insert({ nombre, id_usuario: YO, id_objetivo: oid }).select('id_plantilla').single()).id_plantilla;
    ok(await sb.from('incluye').insert(filas.map(([n, , x], i) => ({ id_plantilla: pl, id_ejercicio: EX[n].id, orden: i + 1, series_objetivo: 1, repeticiones_objetivo: +x.r, descanso_seg: 180 }))));
    const series = filas.map(([n, , x]) => ({ ex: n, w: +x.w || 0, r: +x.r, tipo: 'E', rpe: null }));
    const ses = { n: nombre, t: t0.getTime(), dur: 0, series, likes: new Set(), u: YO, bw: +ME.peso_corporal_kg || null, obj: oid, tipo: 'Test' };
    const row = ok(await sb.from('sesion').insert({ nombre, fecha: ymd(t0), hora_inicio: hms(t0), duracion_min: 1, peso_corporal_kg: +ME.peso_corporal_kg || null, id_objetivo: oid, id_usuario: YO, id_plantilla: pl, tipo: 'Test' }).select('id_sesion').single());
    const ins = await sb.from('serie').insert(series.map(x => ({ id_sesion: row.id_sesion, id_ejercicio: EX[x.ex].id, numero_serie: 1, peso_kg: x.w, repeticiones: x.r, tipo: 'Efectiva', rpe: null })));
    if (ins.error) { await sb.from('sesion').delete().eq('id_sesion', row.id_sesion); throw ins.error; }
    ses.id = row.id_sesion; ses.pl = pl; S.push(ses);
    await recargarPlantillas(); await guardarLogros();
    lsSet(ONB_KEY(), true); st.onb.paso = 5; render(); $('scr').scrollTop = 0;
  } catch (e) { console.error(e); btn.disabled = false; btn.textContent = 'Guardar y ver mis rangos'; $('omsg').className = 'msg e'; $('omsg').textContent = 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.'; }
}

/* INFORME MENSUAL: datos del mes para informe.js (que dibuja el PDF) */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesClave = t => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
const mesNombre = k => MESES[k % 12] + ' ' + Math.floor(k / 12);
function mesesConSesiones() { return [...new Set(S.filter(s => s.u === YO).map(s => mesClave(s.t)))].sort((a, b) => b - a); }
const num1 = v => (Math.round(v * 10) / 10).toLocaleString('es-ES');
function mapaInforme(r, entrenados) { // mapa muscular con colores explícitos (sin CSS) para el PDF
  const F = FORMAS[ME.mapa_muscular === 'Mujer' ? 'mujer' : 'hombre'];
  const pts = L => L.map(p => p.join(',')).join(' '), espejo = ['', ' transform="translate(200,0) scale(-1,1)"'];
  const pelo = L => L ? espejo.map(t => `<g${t}><polygon fill="#C4CCC7" points="${pts(L)}"/></g>`).join('') : '';
  const color = m => entrenados.has(m) ? R[r.mus[m]].c : '#D3DAD5';
  const vista = (parts, label, ox, back) => {
    let g = `<g transform="translate(${ox},0)">${back ? '' : pelo(F.pelo_frente)}<polygon fill="#EEF1EF" stroke="#C4CCC7" stroke-width="1" points="${pts(F.sil)}"/>`;
    espejo.forEach(t => { g += `<g${t}>` + parts.map(([m, ps]) => ps.map(pl => `<polygon fill="${color(m)}" stroke="#FFFFFF" stroke-width="0.6" points="${pts(pl)}"/>`).join('')).join('') + '</g>'; });
    g += back ? pelo(F.pelo_espalda) + (F.coleta ? `<polygon fill="#C4CCC7" points="${pts(F.coleta)}"/>` : '') : pelo(F.flequillo);
    return g + `<text x="100" y="366" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" font-weight="700" fill="#5F6B64">${label}</text></g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="262" height="372" viewBox="34 0 262 372"><rect x="34" y="0" width="262" height="372" fill="#FFFFFF"/>${vista(F.front, 'FRENTE', 0, false)}${vista(F.back, 'ESPALDA', 130, true)}</svg>`;
}
function datosInforme(k) {
  const y = Math.floor(k / 12), m = k % 12, ini = new Date(y, m, 1).getTime(), fin = new Date(y, m + 1, 1).getTime(), iniP = new Date(y, m - 1, 1).getTime();
  const nd = new Date(y, m + 1, 0).getDate(), hasta = Math.min(fin, Date.now());
  const semanas = Math.max(1, (hasta - ini) / DAY / 7);
  const mias = S.filter(s => s.u === YO), ses = mias.filter(s => s.t >= ini && s.t < fin), prev = mias.filter(s => s.t >= iniP && s.t < ini);
  const efect = s => s.series.filter(x => x.tipo === 'E' && EX[x.ex]);
  const stats = L => ({ n: L.length, dias: new Set(L.map(s => new Date(s.t).getDate())).size, min: L.reduce((a, s) => a + (+s.dur || 0), 0), vol: L.reduce((a, s) => a + vol(s), 0), ser: L.reduce((a, s) => a + efect(s).length, 0) });
  const A = stats(ses), B = stats(prev), mesPrev = MESES[(m + 11) % 12];
  const kpi = (l, v, a, b) => { const d = prev.length && b > 0 ? Math.round((a - b) / b * 100) : null; return { l, v, d: d == null ? null : `${d > 0 ? '+' : ''}${d} % vs ${mesPrev.slice(0, 3)}.`, dn: d }; };
  const horas = mn => mn >= 60 ? `${Math.floor(mn / 60)} h ${mn % 60} min` : `${mn} min`;
  // objetivo del mes: el más usado en sus sesiones
  const cuenta = {}; ses.forEach(s => { const o = objDe(s.obj).id; cuenta[o] = (cuenta[o] || 0) + 1; });
  const top = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0], ob = objDe(top ? +top[0] : undefined);
  // constancia: semanas (de lunes a domingo) del mes
  const semanaDe = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  const porSemana = {}; for (let t = ini; t < hasta; t += DAY) porSemana[semanaDe(t)] ||= 0; ses.forEach(s => porSemana[semanaDe(s.t)] = (porSemana[semanaDe(s.t)] || 0) + 1);
  const nSem = Object.keys(porSemana).length, sem2 = Object.values(porSemana).filter(c => c >= 2).length;
  // fuerza
  const mI = marks(YO, ini), rI = ranks(YO, ini), rF = ranks(YO, fin);
  const cnt = {}; ses.forEach(s => efect(s).forEach(x => cnt[x.ex] = (cnt[x.ex] || 0) + 1));
  const mejorEn = (s, n) => Math.max(0, ...s.series.filter(x => x.tipo === 'E' && x.ex === n).map(x => e1(x.w, x.r)));
  const ejercicios = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => {
    const L = ses.filter(s => s.series.some(x => x.tipo === 'E' && x.ex === n));
    const a = mejorEn(L[0], n), b = mejorEn(L[L.length - 1], n), c = a > 0 ? Math.round((b - a) / a * 100) : null;
    const o = rF.ex[n] ? rF.ex[n].o : null;
    return { n, ses: L.length, ini: a > 0 ? kg(a) : 'Sin lastre', fin: b > 0 ? kg(b) : 'Sin lastre', cambio: c == null || b <= 0 || L.length < 2 ? '-' : `${c > 0 ? '+' : ''}${c} %`, cn: c == null || b <= 0 || L.length < 2 ? 0 : c, rango: o == null ? null : { n: R[o].n, c: R[o].c } };
  });
  const mejorMes = {}; ses.forEach(s => efect(s).forEach(x => { mejorMes[x.ex] = Math.max(mejorMes[x.ex] || 0, e1(x.w, x.r)); }));
  const batidos = Object.keys(mejorMes).filter(n => mI[n] && mejorMes[n] > mI[n].v).length, nuevos = Object.keys(mejorMes).filter(n => !mI[n]).length;
  const txtNuevos = nuevos ? `${nuevos} ${nuevos === 1 ? 'ejercicio nuevo' : 'ejercicios nuevos'}` : '';
  const records = batidos ? `Has superado tu mejor marca en ${batidos} ${batidos === 1 ? 'ejercicio' : 'ejercicios'}${nuevos ? ` y has registrado ${txtNuevos}` : ''}.` : nuevos ? `Has registrado ${txtNuevos}. Desde aquí, a superar marcas.` : 'Este mes no has superado ninguna mejor marca.';
  // rangos y logros
  const entrenados = new Set(Object.keys(rF.ex).map(n => EX[n].p));
  const subidas = MUS.filter(x => rF.mus[x] > rI.mus[x]).sort((a, b) => rF.mus[b] - rF.mus[a]).map(x => ({ m: x, de: R[rI.mus[x]].n, a: R[rF.mus[x]].n }));
  const logros = Object.entries(OBTF).filter(([, f]) => { const t = new Date(f + 'T12:00:00').getTime(); return t >= ini && t < fin; }).map(([n]) => { const l = LOGROS.find(x => x.n === n); return { n, d: l ? l.d : '' }; });
  // volumen por músculo (series efectivas semanales, conteo fraccional)
  const vz = {}; MUS.forEach(x => vz[zona(x)] = 0);
  ses.forEach(s => efect(s).forEach(x => { const e = EX[x.ex], ms = new Map(); ms.set(zona(e.p), 1); e.s.forEach(z => { const q = zona(z); if (!ms.has(q)) ms.set(q, 0.5); }); ms.forEach((f, q) => vz[q] += f); }));
  const volumen = Object.entries(vz).map(([z, t]) => { const v = t / semanas, est = estado(v, ob); return { z, v, est, txt: v > 0 ? fmtS(v) : '0' }; });
  const volEscala = Math.max(ob.smax * 1.4, ...volumen.map(v => v.v * 1.05), 1);
  // equilibrio a final de mes
  const eq = equilibrio(YO, hasta);
  const rel = r => r < 0.1 ? 'menos de 0,1' : r >= 9 ? 'solo un lado' : (Math.round(r * 100) / 100).toLocaleString('es-ES');
  const equil = eq.map(p => { return { n: p.n, ratio: p.rf == null ? 'Fuerza: faltan marcas' : 'Fuerza: ' + rel(p.rf), nota: p.rv == null ? 'Series: pocas' : `Series: ${rel(p.rv)} (${Math.round(p.sa)} / ${Math.round(p.sb)})`, estado: p.estado === 'ok' ? 'Equilibrado' : p.estado === 'des' ? 'Desequilibrio' : 'Sin datos', e: p.estado }; });
  // recomendaciones (máximo 4, por prioridad)
  const recs = [], frec = A.n / semanas;
  if (A.n && frec < 2 && semanas >= 2) recs.push({ t: 'Entrena al menos 2 días por semana', txt: `Este mes has hecho una media de ${num1(frec)} sesiones por semana. Trabajar cada músculo 2 veces por semana da más resultados que hacerlo una sola vez, con el mismo volumen total.`, src: 'Schoenfeld, Ogborn y Krieger (2016), Sports Med 46(11):1689-97 · ACSM (2009), Med Sci Sports Exerc 41(3):687-708.' });
  eq.filter(p => p.estado === 'des' && p.debil).slice(0, 2).forEach(p => { const d = p.debil === 'b' ? p.b : p.a; recs.push({ t: `Equilibra ${p.n.toLowerCase()}`, txt: `${d} va por detrás de su antagonista. ${p.debil === 'b' ? p.consejo : 'Dale algo más de trabajo a ese lado.'} Un desequilibrio grande entre músculos opuestos se asocia a más riesgo de lesión.`, src: 'Croisier y col. (2008), Am J Sports Med 36(8):1469-75 · Negrete y col. (2013), Int J Sports Phys Ther 8(2):138-44.' }); });
  const GRANDES = ['Cuádriceps', 'Isquiotibiales', 'Glúteos', 'Dorsales', 'Pecho (total)'];
  const bajos = volumen.filter(v => v.est === 'bajo' || (v.v === 0 && GRANDES.includes(v.z))).sort((a, b) => a.v - b.v).slice(0, 3);
  if (A.n && bajos.length) recs.push({ t: `Sube el volumen de ${bajos.map(v => v.z.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' y $1')}`, txt: `Para ${ob.n.toLowerCase()} la referencia es de ${ob.smin} a ${ob.smax} series efectivas por músculo y semana, y te has quedado en ${bajos.map(v => `${fmtS(v.v)} (${v.z.toLowerCase()})`).join(', ')}. Añade 2-4 series semanales a cada uno.`, src: 'Schoenfeld, Ogborn y Krieger (2017), J Sports Sci 35(11):1073-82 · Baz-Valle y col. (2022), J Hum Kinet 81:199-210.' });
  const estancados = Object.keys(cnt).filter(n => mI[n] && mI[n].v > 0 && ses.filter(s => s.series.some(x => x.tipo === 'E' && x.ex === n)).length >= 3 && (mejorMes[n] || 0) <= mI[n].v).slice(0, 2);
  if (estancados.length) recs.push({ t: `Rompe el estancamiento en ${estancados.join(' y ').toLowerCase()}`, txt: `Has entrenado ${estancados.length > 1 ? 'estos ejercicios' : 'este ejercicio'} al menos 3 veces este mes sin superar tu mejor marca. Cambia unas semanas el rango de repeticiones o haz una semana de descarga con un 40-60 % menos de volumen.`, src: 'Kraemer y Ratamess (2004), Med Sci Sports Exerc 36(4):674-88 · ACSM (2009).' });
  const altos = volumen.filter(v => v.est === 'alto').sort((a, b) => b.v - a.v).slice(0, 2);
  if (altos.length) recs.push({ t: `Vigila el volumen de ${altos.map(v => v.z.toLowerCase()).join(' y ')}`, txt: `Estás por encima de ${ob.smax} series semanales. Más volumen sigue sumando, pero cada vez menos, y aumenta la fatiga: si no notas progreso, reparte esas series en otros músculos.`, src: 'Pelland y col. (2024), SportRxiv · Schoenfeld, Ogborn y Krieger (2017).' });
  if (!recs.length) recs.push({ t: 'Buen mes: sigue así', txt: 'Frecuencia, volumen y equilibrio están en rango. Sigue con la progresión doble: cuando completes el máximo de repeticiones en todas las series, sube la carga un 2-5 %.', src: 'ACSM (2009), Med Sci Sports Exerc 41(3):687-708.' });
  const mes = mesNombre(k);
  return {
    nombre: ME.nombre || 'Sin nombre', mes: mes[0].toUpperCase() + mes.slice(1), mesPrev: prev.length ? mesPrev : null,
    generado: new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }), objetivo: { n: ob.n, smin: ob.smin, smax: ob.smax },
    kpis: [kpi('SESIONES', String(A.n), A.n, B.n), kpi('DÍAS', String(A.dias), A.dias, B.dias), kpi('TIEMPO', horas(A.min), A.min, B.min), kpi('VOLUMEN', fmt(A.vol) + ' kg', A.vol, B.vol), kpi('SERIES', String(A.ser), A.ser, B.ser)],
    cal: { nd, ini: (new Date(y, m, 1).getDay() + 6) % 7, dias: [...new Set(ses.map(s => new Date(s.t).getDate()))] },
    constancia: [['Días entrenados', `${A.dias} de ${nd}`], ['Sesiones por semana', num1(A.n / semanas)], ['Duración media', A.n ? `${Math.round(A.min / A.n)} min` : '-'], ['Semanas con 2 o más sesiones', `${sem2} de ${nSem}`]],
    acsm: 'Referencia del ACSM (2009): 2-3 días por semana si empiezas, 3-4 si tienes experiencia intermedia y 4-6 si eres avanzado.',
    ejercicios, records, subidas, logros, mapaSvg: mapaInforme(rF, entrenados), leyenda: R.map(r => ({ n: r.n, c: r.c })),
    volumen, volEscala, equilibrio: equil, recs: recs.slice(0, 4)
  };
}
async function descargarPdf(bytes, nombre) {
  const file = new File([bytes], nombre, { type: 'application/pdf' });
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let hecho = false;
  if (ios && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: nombre }); hecho = true; } catch (e) { if (e.name === 'AbortError') hecho = true; }
  }
  if (!hecho) { const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
}
async function generarInforme(btn) {
  const k = +$('mesinf').value, txt = btn.textContent;
  btn.disabled = true; btn.textContent = 'Preparando…';
  try {
    const { crearInforme } = await import('./informe.js?v=1');
    const bytes = await crearInforme(datosInforme(k));
    descargarPdf(bytes, `VYNT-informe-${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}.pdf`);
    toast('Informe listo');
  } catch (e) { console.error(e); toast(navigator.onLine ? 'No se pudo crear el informe. Inténtalo otra vez.' : 'Sin conexión: abre la app con internet una vez para poder crear informes.'); }
  btn.disabled = false; btn.textContent = txt;
}
function vInformeCard() {
  const ms = mesesConSesiones();
  return `<section class="card cut"><h2>Informe mensual</h2>
   <p class="small mut" style="margin:0 0 10px">Un PDF con tu mes: constancia, fuerza, rangos, volumen por músculo, equilibrio y recomendaciones con su base científica.</p>
   ${ms.length ? `<div class="row" style="gap:8px"><select class="sel grow" id="mesinf" aria-label="Mes del informe" style="min-height:44px">${ms.map(k => `<option value="${k}">${esc(mesNombre(k)[0].toUpperCase() + mesNombre(k).slice(1))}</option>`).join('')}</select><button class="btn pri" type="button" data-informe>Descargar PDF</button></div>` : '<p class="small mut" style="margin:0">Podrás crearlo cuando termines tu primera sesión.</p>'}</section>`;
}

/* EJERCICIOS PROPIOS (CREA): cada usuario puede crear hasta 20 */
const MAX_PROPIOS = 20;
const PLANOS = ['Sagital', 'Frontal', 'Transversal', 'Sagital y frontal', 'Sagital y transversal', 'Frontal y transversal', 'Sagital, frontal y transversal', '— (isométrico)'];
const EQUIPOS = ['Barra', 'Barra Z', 'Mancuernas', 'Kettlebell', 'Disco', 'Máquina', 'Multipower', 'Polea', 'Peso corporal', 'Accesorio'];
const propios = () => Object.values(EX).filter(e => e.cr === YO);
let ejd = null; // borrador del formulario
function abrirFormEj(n) {
  if (st.live) { toast('Termina la sesión en curso para crear o editar ejercicios.'); return false; }
  const e = n ? EX[n] : null;
  if (!e && propios().length >= MAX_PROPIOS) { toast(`Has llegado al máximo de ${MAX_PROPIOS} ejercicios propios.`); return false; }
  ejd = e ? { id: e.id, viejo: e.n, n: e.n, eq: e.eq === '—' ? '' : e.eq, t: e.t, pl: e.pl === 'Sin indicar' ? '' : e.pl, ar: e.ar === 'Sin indicar' ? '' : e.ar, d: e.d === 'Ejercicio personalizado.' ? '' : e.d, p: e.p, s: [...e.s], base: '', volver: st.sheet, exn: st.exn }
    : { id: null, n: bq.q.trim().slice(0, 60), eq: '', t: 'Compuesto', pl: '', ar: '', d: '', p: null, s: [], base: '', volver: st.sheet, exn: st.exn };
  st.sheet = 'ejform'; return true;
}
function leerFormEj() { // guarda en el borrador lo escrito antes de volver a pintar
  const f = $('fej'); if (!f || !ejd) return;
  ejd.n = f.ejn.value; ejd.eq = f.ejeq.value; ejd.pl = f.ejpl.value; ejd.ar = f.ejar.value; ejd.d = f.ejd.value; ejd.base = f.ejbase ? f.ejbase.value : ejd.base;
}
function basesPara(p) { // ejercicios del catálogo con el mismo músculo principal (o del mismo grupo si no hay)
  const cat = Object.values(EX).filter(e => !e.cr);
  let l = cat.filter(e => e.p === p); if (!l.length) l = cat.filter(e => M2G[e.p] === M2G[p]);
  return l.sort((a, b) => a.n.localeCompare(b.n, 'es'));
}
function vEjForm() {
  const x = ejd, edit = x.id != null, bases = x.p ? basesPara(x.p) : [];
  if (x.base && !bases.some(b => String(b.id) === String(x.base))) x.base = '';
  const b = x.base ? EXID[+x.base] : null, t = b ? umbralesMios(b) : null;
  return `<button class="back" type="button" data-cancelej>← Cancelar</button><h1 style="margin:6px 0 4px">${edit ? 'Editar ejercicio' : 'Crear ejercicio'}</h1>
  <p class="small mut" style="margin:0 0 14px">${edit ? 'Los cambios se aplican también a tus sesiones anteriores.' : `Te quedan ${MAX_PROPIOS - propios().length} de ${MAX_PROPIOS} ejercicios propios. Solo tú puedes usarlo; tus amigos lo verán en tus sesiones.`}</p>
  <form id="fej" novalidate>
   <label class="fld"><span class="eyebrow">Nombre</span><input class="txt" name="ejn" maxlength="60" required value="${esc(x.n)}" placeholder="Press inclinado en máquina convergente"></label>
   <div class="grid2"><label class="fld"><span class="eyebrow">Equipamiento</span><select class="sel" name="ejeq" style="width:100%;min-height:44px"><option value="">Sin indicar</option>${EQUIPOS.map(q => `<option ${x.eq === q ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></label>
   <div class="fld"><span class="eyebrow">Tipo</span><div class="seg" role="group" aria-label="Tipo" style="margin:0">${['Compuesto', 'Aislamiento'].map(v => `<button type="button" data-ejtipo="${v}" aria-pressed="${x.t === v}">${v}</button>`).join('')}</div></div></div>
   <div style="margin-bottom:12px"><span class="eyebrow" style="display:block;margin-bottom:4px">Músculos</span><span class="small mut" style="display:block;margin:2px 0 6px">${x.p ? 'Toca otros músculos para marcarlos como secundarios. Toca el principal para quitarlo.' : 'Toca el músculo <b style="color:var(--ink)">principal</b> en el mapa.'}</span>
    <section class="card" style="margin:0">${body(m => m === x.p ? 'var(--rojo)' : x.s.includes(m) ? 'var(--rojo2)' : '#26302B', { tap: true, label: 'Elige los músculos' })}
    <div class="legend" style="margin-top:6px">${x.p ? `<span><i class="sq" style="background:var(--rojo)"></i>${esc(x.p)} (principal)</span>` : '<span class="mut">Sin músculo principal</span>'}${x.s.map(m => `<span><i class="sq" style="background:var(--rojo2)"></i>${esc(m)}</span>`).join('')}</div></section></div>
   ${x.p ? `<label class="fld"><span class="eyebrow">Se parece a…</span><span class="small mut" style="display:block;margin:2px 0 6px">Tu ejercicio copiará los pesos mínimos de cada rango de este ejercicio del catálogo. Elige uno con una dificultad parecida.</span>
    <select class="sel" name="ejbase" style="width:100%;min-height:44px">${edit ? '<option value="">Mantener los niveles actuales</option>' : '<option value="">Elige un ejercicio…</option>'}${bases.map(e => `<option value="${e.id}" ${String(x.base) === String(e.id) ? 'selected' : ''}>${esc(e.n)}</option>`).join('')}</select></label>
    ${t ? `<div class="row" style="flex-wrap:wrap;gap:4px;margin:-4px 0 12px">${t.slice(1).map((v, i) => `<span class="tag" style="border-left:3px solid ${R[i + 1].c}">${esc(R[i + 1].n)} ${kg(v)}</span>`).join('')}</div>` : ''}` : ''}
   <details class="fld" ${x.pl || x.ar || x.d ? 'open' : ''}><summary class="eyebrow" style="cursor:pointer;padding:6px 0">Ficha técnica (opcional)</summary>
    <label class="fld"><span class="eyebrow">Plano de movimiento</span><select class="sel" name="ejpl" style="width:100%;min-height:44px"><option value="">Sin indicar</option>${PLANOS.map(q => `<option ${x.pl === q ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></label>
    <label class="fld"><span class="eyebrow">Articulaciones y acción</span><input class="txt" name="ejar" maxlength="200" value="${esc(x.ar)}" placeholder="Hombro: flexión · Codo: extensión"></label>
    <label class="fld"><span class="eyebrow">Cómo se hace</span><textarea class="txt" name="ejd" maxlength="500" rows="3" placeholder="1. Siéntate con la espalda apoyada. 2. Empuja hasta estirar los brazos." style="resize:vertical">${esc(x.d)}</textarea></label></details>
   <p class="msg" id="ejmsg"></p>
   <button class="btn pri full" type="button" data-guardarej ${st.busy ? 'disabled' : ''}>${st.busy ? 'Guardando…' : edit ? 'Guardar cambios' : 'Crear ejercicio'}</button>
   ${edit ? `<button class="btn ghost full" type="button" data-borrarej style="margin-top:10px;color:var(--rojo)">Borrar ejercicio</button>` : ''}
  </form>`;
}
const ERR_EJ = { VYNT_EXISTE: 'Ya existe un ejercicio con ese nombre. Prueba con otro.', VYNT_LIMITE: `Has llegado al máximo de ${MAX_PROPIOS} ejercicios propios.`, VYNT_NOMBRE: 'El nombre debe tener entre 3 y 60 caracteres.', VYNT_USADO: 'No se puede borrar: ya lo has usado en alguna sesión. Puedes editarlo.', VYNT_BASE: 'Elige a qué ejercicio se parece.', VYNT_PROPIO: 'Solo puedes cambiar tus propios ejercicios.' };
const errEj = e => { const m = String(e && (e.message || e)); const k = Object.keys(ERR_EJ).find(k => m.includes(k)); return k ? ERR_EJ[k] : (esRed(e) ? 'Sin conexión. Inténtalo cuando vuelvas a tener red.' : 'No se pudo guardar. Inténtalo otra vez.'); };
async function recargarTodo() { await cargarCatalogo(); await cargarUsuario(); }
async function guardarEj() {
  leerFormEj(); const x = ejd, msg = $('ejmsg'), fallo = t => { msg.className = 'msg e'; msg.textContent = t; };
  const n = x.n.trim().replace(/\s+/g, ' ');
  if (n.length < 3) return fallo(ERR_EJ.VYNT_NOMBRE);
  const choca = Object.values(EX).find(e => e.n.toLowerCase() === n.toLowerCase() && e.id !== x.id);
  if (choca) return fallo(ERR_EJ.VYNT_EXISTE);
  if (!x.p) return fallo('Toca en el mapa el músculo principal.');
  if (x.id == null && !x.base) return fallo(ERR_EJ.VYNT_BASE);
  if (sinRed()) return;
  if (x.id != null && pendientes().some(P => P.items.some(it => it.n === x.viejo))) return fallo('Tienes una sesión con este ejercicio pendiente de subir. Espera a que se suba.');
  const MID = {}; (await mapaMusculos()).forEach(m => MID[m.nombre] = m.id_musculo);
  const args = { p_nombre: n, p_equipamiento: x.eq, p_tipo: x.t, p_plano: x.pl, p_articulaciones: x.ar.trim(), p_descripcion: x.d.trim(), p_principal: MID[x.p], p_secundarios: x.s.map(m => MID[m]).filter(Boolean), p_base: x.base ? +x.base : null };
  st.busy = true; render();
  try {
    if (x.id == null) ok(await sb.rpc('crear_ejercicio', args)); else ok(await sb.rpc('editar_ejercicio', { p_id: x.id, ...args }));
    await recargarTodo();
    st.busy = false; const volver = x.volver;
    if (x.id == null && volver === 'buscar' && bq.pick && EX[n]) { ejd = null; st.sheet = 'buscar'; render(); document.querySelector(`[data-add="${CSS.escape(n)}"]`)?.click(); toast('Ejercicio creado'); return; }
    ejd = null; st.sheet = 'ficha'; st.exn = n; st.fichaPila = []; st.vueltaScroll = 0; st.prevSheet = volver === 'ficha' ? 'buscar' : volver; render(); $('scr').scrollTop = 0;
    toast(x.id == null ? 'Ejercicio creado' : 'Cambios guardados');
  } catch (e) { console.error(e); st.busy = false; render(); fallo(errEj(e)); }
}
let MUSC_IDS = null;
async function mapaMusculos() { if (!MUSC_IDS) MUSC_IDS = await all(() => sb.from('musculo').select('id_musculo,nombre')); return MUSC_IDS; }
async function borrarEj(id) {
  if (sinRed()) return;
  const e = EXID[id]; if (!e) return;
  if (S.some(s => s.u === YO && s.series.some(x => x.ex === e.n))) { toast(ERR_EJ.VYNT_USADO); return; }
  try { ok(await sb.rpc('borrar_ejercicio', { p_id: id })); st.panel = null; ejd = null; st.sheet = 'buscar'; bq.pick = null; await recargarTodo(); render(); toast('Ejercicio borrado'); }
  catch (e) { console.error(e); st.panel = null; render(); toast(errEj(e)); }
}

/* MODO ENTRENADOR · Fase A: ENTRENA (entrenador -> alumnos) */
let VIN = []; // vínculos: { id_entrenador, id_alumno, nombre, estado, permiso_datos_fisicos, fecha_alta }
const ALUS = {}; // datos de cada alumno cargados por su entrenador
const fal = { q: '', res: [], buscando: false };
const miEntrenador = () => VIN.find(v => v.id_alumno === YO && v.estado === 'aceptada');
const invitacionesEntrenador = () => VIN.filter(v => v.id_alumno === YO && v.estado === 'pendiente');
const misAlumnos = () => VIN.filter(v => v.id_entrenador === YO && v.estado === 'aceptada');
const invitacionesEnviadas = () => VIN.filter(v => v.id_entrenador === YO && v.estado === 'pendiente');
async function cargarVinculos() { try { VIN = ok(await sb.rpc('mis_vinculos')) || []; } catch (e) { console.warn('vínculos', e); } }
function aSesiones(rows, series) { // filas de Supabase -> sesiones de la app
  const by = {}; series.sort((a, b) => a.id_serie - b.id_serie).forEach(x => (by[x.id_sesion] ||= []).push(x));
  return rows.map(s => ({ id: s.id_sesion, u: s.id_usuario, n: s.nombre, pl: s.id_plantilla, obj: s.id_objetivo, t: new Date(`${s.fecha}T${s.hora_inicio || '12:00:00'}`).getTime(), dur: s.duracion_min || 0, bw: s.peso_corporal_kg != null ? +s.peso_corporal_kg : null,
    series: (by[s.id_sesion] || []).filter(x => EXID[x.id_ejercicio]).map(x => ({ ex: EXID[x.id_ejercicio].n, w: +x.peso_kg, r: x.repeticiones, tipo: x.tipo === 'Calentamiento' ? 'C' : 'E', rpe: x.rpe })), likes: new Set() })).sort((a, b) => a.t - b.t);
}
async function seriesDe(ids) { const out = []; for (const c of chunk(ids, 150)) out.push(...await all(() => sb.from('serie').select('id_sesion,numero_serie,peso_kg,repeticiones,id_ejercicio,tipo,rpe,id_serie').in('id_sesion', c).order('id_serie'))); return out; }
async function cargarAlumnos() { // resumen de las últimas 4 semanas de todos los alumnos (para los avisos)
  const ids = misAlumnos().map(v => v.id_alumno); st.alumnosCargando = true;
  try {
    if (ids.length) {
      const desde = ymd(new Date(Date.now() - 28 * DAY));
      const [perf, ses, rangos] = await Promise.all([
        all(() => sb.from('usuario').select('id_usuario,nombre,genero,mapa_muscular').in('id_usuario', ids)),
        all(() => sb.from('sesion').select(SES_COLS).in('id_usuario', ids).gte('fecha', desde).order('id_sesion')),
        all(() => sb.from('rango_ejercicio_usuario').select('*').in('id_usuario', ids))]);
      const ser = await seriesDe(ses.map(s => s.id_sesion));
      if (ser.some(x => !EXID[x.id_ejercicio])) await cargarCatalogo(); // ejercicios propios de los alumnos
      const todas = aSesiones(ses, ser);
      ids.forEach(id => {
        const p = perf.find(x => x.id_usuario === id) || {}, logra = {};
        rangos.filter(l => l.id_usuario === id).forEach(l => { const x = EXID[l.id_ejercicio]; if (x) logra[x.n] = { v: +l.mejor_peso_kg, aj: +l.mejor_ajustado_kg, o: l.orden - 1, next: +l.kg_para_siguiente || 0 }; });
        ALUS[id] = { ...(ALUS[id] || {}), id, nombre: p.nombre || VIN.find(v => v.id_alumno === id)?.nombre || 'Alumno', genero: p.genero, mapa: p.mapa_muscular || (p.genero === 'Mujer' ? 'Mujer' : 'Hombre'), ses28: todas.filter(s => s.u === id), logra };
      });
    }
    st.alumnosListos = true;
  } catch (e) { console.error(e); toast('No se pudieron cargar tus alumnos.'); }
  st.alumnosCargando = false;
  if (st.tab === 'amigos' && !document.activeElement?.matches('input')) render();
}
async function cargarAlumnoCompleto(id) { // historial completo y, si hay permiso, peso y edad
  const a = ALUS[id]; if (!a) return; a.cargando = true; render();
  try {
    const v = misAlumnos().find(x => x.id_alumno === id);
    const ses = await all(() => sb.from('sesion').select(SES_COLS).eq('id_usuario', id).order('id_sesion'));
    const ser = await seriesDe(ses.map(s => s.id_sesion));
    if (ser.some(x => !EXID[x.id_ejercicio])) await cargarCatalogo();
    a.datos = null;
    if (v && v.permiso_datos_fisicos) {
      const d = (ok(await sb.rpc('datos_alumno', { p_alumno: id })) || [])[0];
      const pesos = {}; (ok(await sb.rpc('pesos_alumno', { p_alumno: id })) || []).forEach(p => pesos[p.id_sesion] = p.peso_corporal_kg);
      ses.forEach(s => s.peso_corporal_kg = pesos[s.id_sesion] ?? null);
      if (d) a.datos = { peso: d.peso_corporal_kg, nac: d.fecha_nacimiento };
      const obt = await all(() => sb.from('obtiene').select('id_logro,fecha').eq('id_usuario', id));
      a.obtf = {}; obt.forEach(o => { const l = LOGROS.find(x => x.id === o.id_logro); if (l) a.obtf[l.n] = o.fecha; });
    }
    a.full = aSesiones(ses, ser);
    a.coms = []; for (const c of chunk(ses.map(s => s.id_sesion), 150)) a.coms.push(...await all(() => sb.from('comentario').select('*').eq('id_usuario', YO).in('id_sesion', c)));
  } catch (e) { console.error(e); toast('No se pudieron cargar los datos del alumno.'); }
  a.cargando = false; if (st.sheet === 'alumno') render();
}
// Calcula con los datos del alumno usando las mismas funciones que para uno mismo
function conAlumno(id, sesiones, fn) {
  const g = { YO, ME, S, UID, LOGRA, OBTF }, a = ALUS[id];
  try {
    UID = { ...UID, [id]: { id, n: a.nombre, g: a.genero, mapa: a.mapa, c: '#3DBB2E' } };
    LOGRA = { ...LOGRA, [id]: a.logra || {} }; S = sesiones;
    if (a.datos) { YO = id; ME = { ...g.ME, id_usuario: id, nombre: a.nombre, genero: a.genero, mapa_muscular: a.mapa, peso_corporal_kg: a.datos.peso, fecha_nacimiento: a.datos.nac }; OBTF = a.obtf || {}; }
    else ME = { ...g.ME, mapa_muscular: a.mapa };
    return fn(id);
  } finally { YO = g.YO; ME = g.ME; S = g.S; UID = g.UID; LOGRA = g.LOGRA; OBTF = g.OBTF; }
}
const GRANDES_M = ['Cuádriceps', 'Isquiotibiales', 'Glúteos', 'Dorsales', 'Pecho (total)'];
function volumenMedio(uid, dias) {
  const v = {}; MUS.forEach(m => v[zona(m)] = 0);
  S.filter(s => s.u === uid && s.t > Date.now() - dias * DAY).forEach(s => s.series.forEach(x => {
    if (x.tipo !== 'E' || !EX[x.ex]) return; const e = EX[x.ex], ms = new Map(); ms.set(zona(e.p), 1); e.s.forEach(m => { const z = zona(m); if (!ms.has(z)) ms.set(z, 0.5); }); ms.forEach((f, z) => v[z] += f);
  }));
  Object.keys(v).forEach(z => v[z] /= dias / 7); return v;
}
function objetivoPeriodo(uid, dias) { const c = {}; S.filter(s => s.u === uid && s.t > Date.now() - dias * DAY).forEach(s => { const o = objDe(s.obj).id; c[o] = (c[o] || 0) + 1; }); const b = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return objDe(b ? +b[0] : undefined); }
function avisosAlumno(id) { // avisos automáticos con sus últimas 4 semanas
  const a = ALUS[id]; if (!a || !a.ses28) return [];
  return conAlumno(id, a.ses28, uid => {
    const L = S.filter(s => s.u === uid), av = [];
    const ult = L.length ? L[L.length - 1].t : null, dias = ult ? Math.floor((Date.now() - ult) / DAY) : null;
    if (!L.length) av.push({ n: 3, t: 'Sin entrenar en las últimas 4 semanas' });
    else if (dias >= 7) av.push({ n: 3, t: `${dias} días sin entrenar` });
    if (L.length && L.length / 4 < 2) av.push({ n: 2, t: `${num1(L.length / 4)} sesiones por semana (menos de 2)` });
    if (L.length) {
      const o = objetivoPeriodo(uid, 28), v = volumenMedio(uid, 28), bajos = GRANDES_M.filter(z => v[z] < o.smin);
      if (bajos.length) av.push({ n: 1, t: `Poco volumen en ${bajos.slice(0, 3).map(z => z.toLowerCase()).join(', ')}` });
      equilibrio(uid, Date.now()).filter(p => p.estado === 'des').slice(0, 2).forEach(p => av.push({ n: 1, t: `Desequilibrio ${p.n.toLowerCase()}` }));
    }
    return av.sort((x, y) => y.n - x.n);
  });
}
const fechaCorta = t => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
function vAlumnos() {
  if (!ME.es_entrenador) return `<section class="card cut"><h2>Modo entrenador</h2><p class="small mut" style="margin:0 0 10px">Actívalo en tu perfil para invitar alumnos y seguir sus entrenamientos.</p><button class="btn full" type="button" data-open="perfil">Ir a mi perfil</button></section>`;
  if (!st.alumnosListos && !st.alumnosCargando) setTimeout(cargarAlumnos);
  const al = misAlumnos(), env = invitacionesEnviadas();
  return `<section class="card cut"><h2>Invitar alumno</h2><p class="small mut" style="margin:0 0 8px">Tu alumno tendrá que aceptar. Verás sus sesiones y sus rangos, y su peso y su edad solo si te da permiso.</p>
  <input class="txt" id="qal" type="search" placeholder="Escribe un nombre" value="${esc(fal.q)}" aria-label="Buscar alumno por nombre" autocomplete="off">
  <div class="list" style="margin-top:6px">${fal.q.trim().length < 2 ? '' : fal.buscando ? '<p class="small mut" style="margin:8px 0 0">Buscando…</p>' : fal.res.length ? fal.res.map(u => {
    const v = VIN.find(x => x.id_entrenador === YO && x.id_alumno === u.id_usuario);
    return `<div class="item"><span class="av" style="background:var(--s3);color:var(--ink)">${esc(u.nombre[0])}</span><span class="grow"><h3>${esc(u.nombre)}</h3></span>${v ? `<span class="small mut">${v.estado === 'aceptada' ? 'Tu alumno' : 'Invitado'}</span>` : `<button class="btn sm pri" type="button" data-invitar="${u.id_usuario}">Invitar</button>`}</div>`;
  }).join('') : '<p class="small mut" style="margin:8px 0 0">No hay nadie con ese nombre.</p>'}</div></section>
  ${env.length ? `<section class="card"><h2>Invitaciones enviadas</h2><div class="list">${env.map(v => `<div class="item"><span class="grow"><h3>${esc(v.nombre)}</h3><span class="small mut">Pendiente</span></span><button class="btn sm" type="button" data-terminar="${v.id_alumno}">Cancelar</button></div>`).join('')}</div></section>` : ''}
  <section class="card cut"><div class="row between"><h2 style="margin:0">Tus alumnos</h2><span class="eyebrow">${al.length}/30</span></div>
  ${!al.length ? vacio('alumnos', 'Aún no tienes alumnos', 'Búscalos por su nombre e invítalos: verás su progreso, podrás asignarles rutinas, crearles planes y comentar sus sesiones.', '', 'margin-top:10px') : st.alumnosCargando && !st.alumnosListos ? esqueleto(3) : `<div class="list" style="margin-top:8px">${al.map(v => {
    const av = avisosAlumno(v.id_alumno);
    return `<button class="item" type="button" data-alumno="${v.id_alumno}" style="align-items:flex-start"><span class="av" style="background:var(--lima);color:var(--onl)">${esc(v.nombre[0])}</span><span class="grow"><h3>${esc(v.nombre)}</h3>
     ${av.length ? av.slice(0, 3).map(x => `<span class="small" style="display:block;color:${x.n >= 3 ? 'var(--rojo)' : '#D9AE2B'}">⚠ ${esc(x.t)}</span>`).join('') : '<span class="small" style="display:block;color:var(--lima)">Todo en orden</span>'}</span><span class="mut" aria-hidden="true">›</span></button>`;
  }).join('')}</div><p class="small mut" style="margin:8px 0 0">Los avisos salen de sus últimas 4 semanas y son orientativos.</p>`}</section>`;
}
function vAlumno(id) {
  const a = ALUS[id], v = misAlumnos().find(x => x.id_alumno === id);
  if (!a || !v) return `<button class="back" type="button" data-close>← Volver</button><div class="empty">Ya no entrenas a esta persona.</div>`;
  if (!a.full && !a.cargando) setTimeout(() => cargarAlumnoCompleto(id));
  const ses = a.full || a.ses28 || [];
  const html = conAlumno(id, ses, uid => {
    const r = ranks(uid), L = S.filter(s => s.u === uid), L28 = L.filter(s => s.t > Date.now() - 28 * DAY);
    const o = objetivoPeriodo(uid, 28), vz = volumenMedio(uid, 28), eq = equilibrio(uid, Date.now());
    const entrenados = new Set(Object.keys(r.ex).filter(n => !EX[n].cr).map(n => EX[n].p));
    const av = avisosAlumno(id);
    return `<section class="card cut"><h2>Avisos</h2>${av.length ? av.map(x => `<p class="small" style="margin:0 0 4px;color:${x.n >= 3 ? 'var(--rojo)' : '#D9AE2B'}">⚠ ${esc(x.t)}</p>`).join('') : '<p class="small" style="margin:0;color:var(--lima)">Todo en orden en las últimas 4 semanas.</p>'}</section>
    <section class="card"><div class="grid3"><div class="stat"><b>${L28.length}</b><span>sesiones en 4 semanas</span></div><div class="stat"><b>${num1(L28.length / 4)}</b><span>por semana</span></div><div class="stat"><b>${L.length ? esc(new Date(L[L.length - 1].t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })) : '—'}</b><span>última sesión</span></div></div></section>
    <section class="card"><div class="row between"><h2 style="margin:0">Rangos</h2>${rk(r.glob, 'Nivel ' + R[r.glob].n)}</div>
     ${body(m => entrenados.has(m) ? R[r.mus[m]].c : '#26302B', { mapa: a.mapa, label: 'Rangos de ' + a.nombre })}
     <p class="small mut" style="margin:6px 0 0">${a.datos ? 'Calculados con su peso y su edad, igual que los ve tu alumno.' : 'Calculados por VYNT con su peso y su edad, sin mostrártelos.'}</p></section>
    <section class="card"><h2>Volumen semanal</h2><p class="small mut" style="margin:0 0 8px">Media de las últimas 4 semanas. Referencia para ${esc(o.n.toLowerCase())}: ${o.smin}-${o.smax} series por músculo.</p>
     <div class="list">${Object.entries(vz).filter(([z, n]) => n > 0 || GRANDES_M.includes(z)).sort((x, y) => y[1] - x[1]).map(([z, n]) => { const e = estado(n, o); return `<div class="item" style="padding:6px 0"><span class="grow small">${esc(z)}</span><b class="small" style="color:${e === 'ok' ? 'var(--lima)' : e === 'bajo' ? '#D9AE2B' : e === 'alto' ? '#5AA9E6' : 'var(--mut)'}">${fmtS(n)}</b></div>`; }).join('')}</div></section>
    <section class="card"><h2>Equilibrio muscular</h2><div class="list">${eq.map(p => `<div class="item" style="padding:6px 0"><span class="grow small">${esc(p.n)}</span><span class="small" style="color:${p.estado === 'ok' ? 'var(--lima)' : p.estado === 'des' ? '#D9AE2B' : 'var(--mut)'}">${p.estado === 'ok' ? 'Equilibrado' : p.estado === 'des' ? 'Desequilibrio' : 'Sin datos'}</span></div>`).join('')}</div></section>
    <section class="card"><h2>Últimas sesiones</h2>${L.length ? `<div class="list">${L.slice(-8).reverse().map(s => { const top = s.series.filter(x => x.tipo === 'E').reduce((m, x) => !m || e1(x.w, x.r) > e1(m.w, m.r) ? x : m, null); const cs = (a.coms || []).filter(c => c.id_sesion === s.id).sort((x, y) => Date.parse(x.fecha) - Date.parse(y.fecha)); return `<div class="item" style="align-items:flex-start;flex-wrap:wrap"><span class="grow"><h3>${esc(s.n)}${esTest(s) ? ' <span class="tag objtag">Test</span>' : ''}</h3><span class="small mut">${esc(fdate(s.t))} · ${s.dur} min · ${fmt(vol(s))} kg${top ? ` · mejor: ${esc(top.ex)} ${kg(top.w)} × ${top.r}` : ''}</span></span><button class="btn sm" type="button" data-comentar="${s.id}">Comentar</button>
     ${cs.map(c => `<span class="small" style="flex-basis:100%;display:flex;gap:6px;align-items:flex-start;margin-top:6px;border-left:2px solid var(--lima);padding-left:8px"><span style="flex:1;white-space:pre-wrap">${esc(c.texto)}<span class="mut" style="display:block">${esc(fechaHora(c.fecha))}${c.leido ? ' · Leído' : ''}</span></span><button class="btn sm ghost" type="button" data-borrarcom="${c.id_comentario}" aria-label="Borrar comentario">✕</button></span>`).join('')}</div>`; }).join('')}</div>` : '<p class="small mut" style="margin:0">Aún no ha entrenado.</p>'}</section>`;
  });
  const meses = a.full ? [...new Set(a.full.map(s => mesClave(s.t)))].sort((x, y) => y - x) : [];
  return `<button class="back" type="button" data-close>← Volver</button>
  <h1 style="margin:6px 0 8px">${esc(a.nombre)}</h1><div style="margin-bottom:10px"><span class="tag objtag">Tu alumno desde el ${esc(fechaCorta(v.fecha_alta))}</span><span class="tag">${v.permiso_datos_fisicos ? 'Ves su peso y su edad' : 'Sin acceso a su peso y su edad'}</span></div>
  ${a.cargando && !a.full ? esqueleto(2, true) : ''}
  ${html}
  ${(() => { const p = planActivo(id); return p ? vPlanCard(p) + `<button class="btn full" type="button" data-verplan="${id}" style="margin:-4px 0 12px">Ver el plan de ${esc(a.nombre)}</button>` : `<section class="card cut"><h2>Plan</h2><p class="small mut" style="margin:0 0 10px">${esc(a.nombre)} no tiene ningún plan activo. Crea uno con una meta, una fecha y los bloques para llegar.</p><button class="btn full" type="button" data-nuevoplan="${id}">+ Crear plan para ${esc(a.nombre)}</button></section>`; })()}
  <section class="card cut"><h2>Rutinas asignadas</h2>
   ${ASIG.filter(p => p.al === id).length ? `<div class="list">${ASIG.filter(p => p.al === id).map(p => { const veces = (a.full || a.ses28 || []).filter(s => s.pl === p.id).length; return `<div class="item"><span class="grow"><h3>${esc(p.n)}</h3><span class="small mut">${esc(objDe(p.o).n)} · ${p.e.length} ejercicios · ${veces ? `hecha ${veces} ${veces === 1 ? 'vez' : 'veces'}` : 'aún sin hacer'}</span></span><button class="btn sm" type="button" data-editasig="${p.id}">Editar</button><button class="btn sm ghost papelera" type="button" data-borrapl="${p.id}" aria-label="Borrar la rutina ${esc(p.n)}">${ICO_PAPELERA}</button></div>`; }).join('')}</div>` : '<p class="small mut" style="margin:0 0 4px">Aún no le has asignado ninguna rutina.</p>'}
   <button class="btn full" type="button" data-nuevaasig="${id}" style="margin-top:10px">+ Nueva rutina para ${esc(a.nombre)}</button></section>
  <section class="card cut"><h2>Informe mensual</h2>${!v.permiso_datos_fisicos ? '<p class="small mut" style="margin:0">Para crear su informe necesitas que tu alumno te deje ver su peso y su edad: los rangos del mes se calculan con ellos. Puede activarlo en su perfil.</p>' : !a.full ? '<p class="small mut" style="margin:0">Cargando…</p>' : meses.length ? `<div class="row" style="gap:8px"><select class="sel grow" id="mesalu" aria-label="Mes del informe" style="min-height:44px">${meses.map(k => `<option value="${k}">${esc(mesNombre(k)[0].toUpperCase() + mesNombre(k).slice(1))}</option>`).join('')}</select><button class="btn pri" type="button" data-informealu="${id}">Descargar PDF</button></div>` : '<p class="small mut" style="margin:0">Aún no hay sesiones.</p>'}</section>
  <button class="btn ghost full" type="button" data-terminar="${id}" style="color:var(--rojo)">Dejar de entrenar a ${esc(a.nombre)}</button>`;
}
async function informeAlumno(id, btn) {
  const k = +$('mesalu').value, a = ALUS[id], txt = btn.textContent; btn.disabled = true; btn.textContent = 'Preparando…';
  try {
    const { crearInforme } = await import('./informe.js?v=1');
    const D = conAlumno(id, a.full, () => datosInforme(k));
    const bytes = await crearInforme(D);
    descargarPdf(bytes, `VYNT-informe-${a.nombre.replace(/[^\p{L}\p{N}]+/gu, '-')}-${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}.pdf`);
    toast('Informe listo');
  } catch (e) { console.error(e); toast('No se pudo crear el informe.'); }
  btn.disabled = false; btn.textContent = txt;
}
let falTimer = null;
function buscarAlumnos() {
  clearTimeout(falTimer);
  if (fal.q.trim().length < 2) { fal.res = []; fal.buscando = false; return; }
  if (!navigator.onLine) { fal.res = []; fal.buscando = false; return; }
  fal.buscando = true;
  falTimer = setTimeout(async () => {
    const q = fal.q; const { data, error } = await sb.rpc('buscar_usuarios', { texto: q });
    if (q !== fal.q) return; fal.buscando = false; fal.res = error ? [] : data;
    if (st.tab === 'amigos' && st.feed === 'alu' && !st.sheet && !st.live) renderKeep('qal');
  }, 300);
}
const ERR_ENT = { VYNT_TIENE: 'Esa persona ya tiene entrenador.', VYNT_LIMITE: 'Has llegado al máximo de 30 alumnos.', VYNT_YA: 'Ya la has invitado.', VYNT_NO_ENTRENADOR: 'Activa el modo entrenador en tu perfil.', VYNT_INVITACION: 'La invitación ya no existe.' };
async function accionEntrena(fn, args, okMsg) {
  if (sinRed()) return false;
  try { ok(await sb.rpc(fn, args)); await cargarVinculos(); await recargarPlantillas(); st.alumnosListos = false; if (okMsg) toast(okMsg); render(); return true; }
  catch (e) { console.error(e); const m = String(e.message || e), k = Object.keys(ERR_ENT).find(k => m.includes(k)); toast(k ? ERR_ENT[k] : 'No se pudo completar. Inténtalo otra vez.'); await cargarVinculos(); render(); return false; }
}
function vEntrenadorPerfil() { // secciones del perfil: ser entrenador y mi entrenador
  const me = miEntrenador(), inv = invitacionesEntrenador(), nal = misAlumnos().length + invitacionesEnviadas().length;
  return `<section class="card cut"><h2>Entrenador</h2>
   <label class="interr"><input type="checkbox" id="esentrenador" ${ME.es_entrenador ? 'checked' : ''}><span>Soy entrenador/a: quiero invitar alumnos y seguir sus entrenamientos${nal ? ` (${misAlumnos().length} alumnos)` : ''}</span></label>
   <h3 style="margin:14px 0 6px">Mi entrenador</h3>
   ${me ? `<div class="item" style="padding:0 0 8px"><span class="av" style="background:var(--lima);color:var(--onl)">${esc(me.nombre[0])}</span><span class="grow"><h3>${esc(me.nombre)}</h3><span class="small mut">Desde el ${esc(fechaCorta(me.fecha_alta))}</span></span></div>
    <label class="interr"><input type="checkbox" id="permisoent" ${me.permiso_datos_fisicos ? 'checked' : ''}><span>Puede ver mi peso corporal y mi edad (datos de salud). Así sus informes y mis rangos coinciden.</span></label>
    <p class="small mut" style="margin:6px 0 10px">Ve tus sesiones, tus series, tus rangos y tus logros, pero no puede cambiar nada.</p>
    <button class="btn ghost full" type="button" data-terminar="${me.id_entrenador}" style="color:var(--rojo)">Dejar de entrenar con ${esc(me.nombre)}</button>`
    : inv.length ? inv.map(v => `<div class="item"><span class="grow"><h3>${esc(v.nombre)}</h3><span class="small mut">Quiere ser tu entrenador/a</span></span><button class="btn sm pri" type="button" data-verinvent="${v.id_entrenador}">Ver</button></div>`).join('')
    : '<p class="small mut" style="margin:0">No tienes entrenador. Si alguien te invita, lo verás aquí y en Inicio.</p>'}</section>`;
}
function panelInvitacion(p) {
  const v = VIN.find(x => x.id_entrenador === p.id && x.id_alumno === YO && x.estado === 'pendiente');
  if (!v) return '';
  return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">Invitación</div><h2 id="pt" style="margin:2px 0 10px">${esc(v.nombre)} quiere ser tu entrenador/a</h2>
   <p class="small" style="line-height:1.5;margin:0 0 8px">Si aceptas, podrá ver tus sesiones, tus series, tus rangos, tus logros, tus ejercicios propios y tus planes. Podrá asignarte rutinas, crearte planes y comentar tus sesiones, pero no cambiar tus sesiones ni tus datos. Solo puedes tener un entrenador y puedes dejarlo cuando quieras.</p>
   <label class="interr" style="margin-bottom:12px"><input type="checkbox" id="permisoinv"><span>Dejarle ver también mi <b>peso corporal y mi edad</b> (datos de salud). Es opcional: lo necesita para crear tu informe mensual. Puedes retirarlo en tu perfil.</span></label>
   <button class="btn pri full" type="button" data-aceptarent="${v.id_entrenador}" style="margin-bottom:8px">Aceptar</button>
   <button class="btn full" type="button" data-rechazarent="${v.id_entrenador}">Rechazar</button></div>`;
}

/* MODO ENTRENADOR · Fase C: COMENTA (comentarios del entrenador en las sesiones) */
let COM = []; // comentarios recibidos en mis sesiones: { id_usuario, id_sesion, fecha, texto, leido, autor }
const comNoLeidos = () => COM.filter(c => !c.leido);
const fechaHora = f => new Date(f).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
async function cargarComentarios() { try { COM = ok(await sb.rpc('mis_comentarios')) || []; } catch (e) { console.warn('comentarios', e); } }
let leyendo = false;
async function marcarLeidos() {
  if (leyendo || !comNoLeidos().length || !navigator.onLine) return; leyendo = true;
  st.comNuevos = new Set(comNoLeidos().map(c => c.id_comentario)); // se resaltan en esta visita
  try { ok(await sb.rpc('leer_comentarios')); COM.forEach(c => c.leido = true); nav(); } catch (e) { console.warn(e); }
  leyendo = false;
}
function vComentariosRecibidos() {
  if (!COM.length) return '';
  const ult = [...COM].sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha)).slice(0, 5);
  return `<section class="card cut"><h2>Comentarios de tu entrenador</h2><div class="list">${ult.map(c => {
    const s = S.find(x => x.id === c.id_sesion), nuevo = !c.leido || st.comNuevos?.has(c.id_comentario);
    return `<div class="item" style="align-items:flex-start;${nuevo ? 'border-left:3px solid var(--lima);padding-left:10px' : ''}"><span class="grow"><span class="small mut" style="display:block">${esc(c.autor)} · ${esc(fechaHora(c.fecha))}${s ? ` · ${esc(s.n)}, ${esc(fdate(s.t))}` : ''}${nuevo ? ' · <b style="color:var(--lima)">Nuevo</b>' : ''}</span><span style="display:block;margin-top:2px;white-space:pre-wrap">${esc(c.texto)}</span></span></div>`;
  }).join('')}</div></section>`;
}
const SUGERENCIAS_COM = ['¡Buena sesión!', 'Cuida la técnica en la bajada.', 'La próxima, sube un poco la carga.', 'Respeta los descansos.', 'Ojo con el volumen: descansa bien.'];
function panelComentar(p) {
  const a = ALUS[p.alu], s = a && (a.full || a.ses28 || []).find(x => x.id === p.sid);
  if (!s) return '';
  return `<div class="velo" data-cerrarpanel></div><div class="hoja cut" role="dialog" aria-modal="true" aria-labelledby="pt" id="hoja"><span class="asa" aria-hidden="true"></span>
   <div class="eyebrow">${esc(a.nombre)} · ${esc(fdate(s.t))}</div><h2 id="pt" style="margin:2px 0 10px">Comentar: ${esc(s.n)}</h2>
   <div class="chips" style="margin-bottom:8px">${SUGERENCIAS_COM.map(t => `<button class="chip" type="button" data-sugcom="${esc(t)}">${esc(t)}</button>`).join('')}</div>
   <label class="fld"><span class="eyebrow">Tu comentario</span><textarea class="txt" id="comtxt" maxlength="500" rows="4" style="resize:vertical" placeholder="Qué ha ido bien y qué mejorar">${esc(p.txt || '')}</textarea></label>
   <p class="small mut" id="comcnt" style="margin:-6px 0 10px;text-align:right">${(p.txt || '').length}/500</p>
   <button class="btn pri full" type="button" data-enviarcom style="margin-bottom:8px">Enviar comentario</button>
   <button class="btn full" type="button" data-cerrarpanel>Cancelar</button></div>`;
}
async function enviarComentario(btn) {
  const p = st.panel, t = ($('comtxt')?.value || '').trim();
  if (!t) { toast('Escribe un comentario.'); return; }
  if (sinRed()) return;
  btn.disabled = true;
  try {
    const row = ok(await sb.from('comentario').insert({ id_usuario: YO, id_sesion: p.sid, texto: t }).select('*').single());
    const a = ALUS[p.alu]; (a.coms ||= []).push(row);
    st.panel = null; render(); toast('Comentario enviado');
  } catch (e) { console.error(e); btn.disabled = false; toast('No se pudo enviar. ¿Sigue siendo tu alumno?'); }
}
async function borrarComentario(alu, id) {
  if (sinRed()) return;
  try {
    ok(await sb.from('comentario').delete().eq('id_comentario', id));
    const a = ALUS[alu]; a.coms = (a.coms || []).filter(c => c.id_comentario !== id); render(); toast('Comentario borrado');
  } catch (e) { console.error(e); toast('No se pudo borrar.'); }
}

/* ACCESO (registro / inicio de sesión) */
function vAuth() {
  const m = st.auth;
  const title = { in: 'Entra a tu cuenta', up: 'Crea tu cuenta', forgot: 'Recuperar contraseña', reset: 'Nueva contraseña', sent: 'Revisa tu correo' }[m];
  let f = '';
  if (m === 'sent') f = `<p>${esc(st.authMsg || '')}</p><button class="btn full" type="button" data-auth="in">Volver a entrar</button>`;
  else f = `<form id="fauth" novalidate>
   ${m === 'up' ? `<label class="fld"><span class="eyebrow">Nombre</span><input class="txt" name="nombre" required maxlength="40" autocomplete="name"></label>` : ''}
   ${m !== 'reset' ? `<label class="fld"><span class="eyebrow">Correo</span><input class="txt" name="email" type="email" required autocomplete="email"></label>` : ''}
   ${m !== 'forgot' ? `<label class="fld"><span class="eyebrow">Contraseña</span><span class="passw"><input class="txt" name="pass" type="password" required minlength="8" autocomplete="${m === 'in' ? 'current-password' : 'new-password'}"><button type="button" class="verpass" data-verpass aria-label="Mostrar contraseña">Ver</button></span></label>${m === 'up' || m === 'reset' ? medidor('fz') : ''}` : ''}
   ${m === 'up' ? `<div class="grid2"><label class="fld"><span class="eyebrow">Género</span><select class="sel" name="genero" style="width:100%;min-height:44px"><option>Hombre</option><option>Mujer</option><option>Otro</option></select></label>
   <label class="fld"><span class="eyebrow">Peso (kg)</span><input class="txt" name="peso" type="number" min="20" max="300" step="0.1" inputmode="decimal" required></label></div>
   <label class="fld"><span class="eyebrow">Fecha de nacimiento</span><input class="txt" name="nac" type="date" required></label>
   <p class="small mut" style="margin:0 0 8px">Tus rangos se ajustan a tu sexo, tu peso y tu edad.</p>
   <label class="interr" style="align-items:flex-start"><input type="checkbox" name="acepto" required><span class="small">He leído la <a href="privacidad" target="_blank" rel="noopener" style="color:var(--lima)">política de privacidad</a> y doy mi consentimiento para que VYNT trate mis datos, incluidos los de salud (peso y edad), para calcular mis rangos.</span></label>` : ''}
   <p class="msg e" id="amsg" role="alert"></p>
   <button class="btn pri full" type="submit">${{ in: 'Entrar', up: 'Crear cuenta', forgot: 'Enviar enlace', reset: 'Guardar contraseña' }[m]}</button></form>
   ${m === 'in' ? `<div class="row between" style="margin-top:8px"><button class="link" type="button" data-auth="up">Crear cuenta</button><button class="link" type="button" data-auth="forgot" style="color:var(--mut)">He olvidado la contraseña</button></div>` : ''}
   ${m === 'up' || m === 'forgot' ? `<button class="link" type="button" data-auth="in" style="margin-top:8px">Ya tengo cuenta</button>` : ''}`;
  return `<div style="min-height:100%;display:flex;flex-direction:column;justify-content:center;padding:24px 6px">
   <h1 class="logo">VYNT</h1><p>Entrena, sube de rango y compite con tus amigos.</p>
   <section class="card cut" style="padding:18px"><h2>${title}</h2>${f}</section>
   <a class="small mut" href="privacidad" target="_blank" rel="noopener" style="text-align:center;margin-top:2px;padding:12px 0">Política de privacidad</a></div>`;
}
function fuerza(p) { // 0-4: longitud, letras, números, mayúsculas/símbolos
  let n = 0; if (p.length >= 8) n++; if (p.length >= 12) n++; if (/[a-zñ]/i.test(p) && /\d/.test(p)) n++; if (/[A-ZÑ]/.test(p) && /[a-zñ]/.test(p) || /[^\w\s]/.test(p)) n++;
  return n;
}
function claveValida(p) { return p.length >= 8 && /[a-zñ]/i.test(p) && /\d/.test(p); }
const medidor = id => `<span class="fuerza" id="${id}" aria-live="polite"><span class="pista"><i></i></span><b></b></span>`;
function pintarFuerza(input) {
  const box = input.closest('form')?.querySelector('.fuerza'); if (!box) return;
  const n = input.value ? fuerza(input.value) : 0, txt = ['', 'Débil', 'Mejorable', 'Buena', 'Muy buena'][n];
  box.querySelector('i').style.width = (n * 25) + '%'; box.querySelector('i').style.background = n <= 1 ? 'var(--rojo)' : n === 2 ? '#D9AE2B' : 'var(--lima)';
  box.querySelector('b').textContent = input.value ? (claveValida(input.value) ? txt : 'Mínimo 8 caracteres, con letras y números') : '';
}
const traducir = msg => {
  const m = String(msg || '');
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Tienes que confirmar tu correo antes de entrar. Busca el email de VYNT (mira también en spam).';
  if (/already registered|already been registered/i.test(m)) return 'Ya existe una cuenta con ese correo.';
  if (/Password should be at least|weak|Password should contain/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres, con letras y números.';
  if (/same password|different from the old/i.test(m)) return 'La contraseña nueva tiene que ser distinta de la anterior.';
  if (/rate limit|too many/i.test(m)) return 'Demasiados intentos seguidos. Espera unos minutos.';
  if (/valid email|invalid format/i.test(m)) return 'Escribe un correo válido.';
  return 'Algo ha fallado: ' + m;
};
async function enviarAuth(form) {
  const fd = new FormData(form), g = k => String(fd.get(k) || '').trim();
  const msg = $('amsg'); msg.textContent = '';
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    const m = st.auth;
    if (m !== 'reset' && !/^\S+@\S+\.\S+$/.test(g('email'))) throw new Error('valid email');
    if (m === 'in' && !g('pass')) throw new Error('Invalid login credentials');
    if ((m === 'up' || m === 'reset') && !claveValida(g('pass'))) throw new Error('Password should be at least 8');
    if (m === 'in') ok(await sb.auth.signInWithPassword({ email: g('email'), password: g('pass') }));
    if (m === 'up') {
      if (!g('nombre')) { msg.textContent = 'Escribe tu nombre.'; btn.disabled = false; return; }
      if (!(+g('peso') >= 20 && +g('peso') <= 300)) { msg.textContent = 'Escribe tu peso corporal: lo usamos para ajustar tus rangos.'; btn.disabled = false; return; }
      if (!g('nac') || edadEn(g('nac'), Date.now()) > 100) { msg.textContent = 'Escribe una fecha de nacimiento válida: la edad ajusta tus rangos.'; btn.disabled = false; return; }
      if (edadEn(g('nac'), Date.now()) < 14) { msg.textContent = 'Para usar VYNT tienes que tener al menos 14 años.'; btn.disabled = false; return; }
      if (fd.get('acepto') !== 'on') { msg.textContent = 'Para crear la cuenta tienes que aceptar la política de privacidad.'; btn.disabled = false; return; }
      const data = ok(await sb.auth.signUp({ email: g('email'), password: g('pass'), options: { emailRedirectTo: location.origin, data: { nombre: g('nombre'), genero: g('genero'), peso_corporal_kg: g('peso'), fecha_nacimiento: g('nac'), consentimiento: 'true' } } }));
      if (!data.session) { st.auth = 'sent'; st.authMsg = `Te hemos enviado un correo a ${g('email')} para confirmar la cuenta. Ábrelo y pulsa el enlace; volverás aquí con la sesión iniciada.`; showAuth(); }
    }
    if (m === 'forgot') { ok(await sb.auth.resetPasswordForEmail(g('email'), { redirectTo: location.origin })); st.auth = 'sent'; st.authMsg = 'Si hay una cuenta con ese correo, te llegará un enlace para poner una contraseña nueva.'; showAuth(); }
    if (m === 'reset') { ok(await sb.auth.updateUser({ password: g('pass') })); st.auth = 'in'; toast('Contraseña cambiada'); const { data } = await sb.auth.getSession(); if (data.session) boot(data.session.user); }
  } catch (e) { msg.textContent = traducir(e.message); }
  btn.disabled = false;
}
function showAuth() {
  $('tabs').hidden = true; const s = $('scr'); s.hidden = false; s.style.paddingBottom = '24px';
  s.innerHTML = vAuth();
  quitarSplash();
}

/* pantalla de carga */
const T_INICIO = Date.now();
const SPLASH = '<svg class="sv" viewBox="0 0 100 100" aria-hidden="true"><polygon points="12.0,46.0 1.0,38.0 6.0,62.0" fill="#287a1e" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-60px;--ty:60px;--r:-180deg;animation-delay:0ms"/><polygon points="88.0,46.0 99.0,38.0 94.0,62.0" fill="#287a1e" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:113px;--ty:-131px;--r:-83deg;animation-delay:30ms"/><polygon points="30.0,16.0 36.0,2.0 42.0,16.0" fill="#6ecc62" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-86px;--ty:-122px;--r:14deg;animation-delay:60ms"/><polygon points="44.0,16.0 50.0,-2.0 56.0,16.0" fill="#6ecc62" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:139px;--ty:113px;--r:111deg;animation-delay:90ms"/><polygon points="58.0,16.0 64.0,2.0 70.0,16.0" fill="#6ecc62" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-112px;--ty:-104px;--r:-152deg;animation-delay:120ms"/><polygon points="50.0,12.0 84.6,32.0 65.9,42.8 50.0,33.6" fill="#8ed886" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:85px;--ty:-95px;--r:-55deg;animation-delay:150ms"/><polygon points="84.6,32.0 84.6,72.0 65.9,61.2 65.9,42.8" fill="#5ac54d" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-138px;--ty:86px;--r:42deg;animation-delay:180ms"/><polygon points="84.6,72.0 50.0,92.0 50.0,70.4 65.9,61.2" fill="#2e8c22" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:111px;--ty:-77px;--r:139deg;animation-delay:210ms"/><polygon points="50.0,92.0 15.4,72.0 34.1,61.2 50.0,70.4" fill="#226719" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-84px;--ty:-68px;--r:-124deg;animation-delay:240ms"/><polygon points="15.4,72.0 15.4,32.0 34.1,42.8 34.1,61.2" fill="#319625" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:137px;--ty:139px;--r:-27deg;animation-delay:270ms"/><polygon points="15.4,32.0 50.0,12.0 50.0,33.6 34.1,42.8" fill="#6ecc62" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-110px;--ty:-130px;--r:70deg;animation-delay:300ms"/><polygon points="50.0,33.6 65.9,42.8 50.0,52.0" fill="#a8e0a1" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:83px;--ty:-121px;--r:167deg;animation-delay:330ms"/><polygon points="65.9,42.8 65.9,61.2 50.0,52.0" fill="#81d377" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-136px;--ty:112px;--r:-96deg;animation-delay:360ms"/><polygon points="65.9,61.2 50.0,70.4 50.0,52.0" fill="#50c243" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:109px;--ty:-103px;--r:1deg;animation-delay:390ms"/><polygon points="50.0,70.4 34.1,61.2 50.0,52.0" fill="#37a829" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-82px;--ty:-94px;--r:98deg;animation-delay:420ms"/><polygon points="34.1,61.2 34.1,42.8 50.0,52.0" fill="#64c958" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:135px;--ty:85px;--r:-165deg;animation-delay:450ms"/><polygon points="34.1,42.8 50.0,33.6 50.0,52.0" fill="#94da8c" stroke="#070908" stroke-width="0.8" class="faceta" style="--tx:-108px;--ty:-76px;--r:-68deg;animation-delay:480ms"/><g class="galon-in" style="animation-delay:697ms"><g transform="translate(32.6,34.6) scale(1.45)"><path d="M5,6 L12,19 L19,6" stroke="#070908" stroke-width="3.4" fill="none" stroke-linejoin="miter" stroke-linecap="square"/></g></g></svg><div class="marca2" aria-hidden="true">VYNT</div><i class="linea"></i>';
let splashFuera = false;
function mostrarSplash() { const b = $('boot'); b.className = 'load'; b.innerHTML = SPLASH; b.hidden = false; splashFuera = false; }
async function quitarSplash() {
  const b = $('boot'); if (splashFuera || b.hidden) return; splashFuera = true;
  const espera = 1650 - (Date.now() - T_INICIO); if (espera > 0) await new Promise(r => setTimeout(r, espera));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { b.classList.add('abre'); await new Promise(r => setTimeout(r, 320)); b.hidden = true; return; }
  b.classList.add('recoge'); await new Promise(r => setTimeout(r, 340));
  const app = $('app'); app.classList.add('llega'); b.classList.add('abre');
  await new Promise(r => setTimeout(r, 720));
  b.hidden = true; b.className = 'load'; app.classList.remove('llega');
}

/* render */
let fotoTimer = null, restTimer = null;
/* pantalla siempre encendida mientras hay una sesión en curso (Wake Lock API; si el navegador no la tiene, no pasa nada) */
let bloqueoPantalla = null;
async function pantallaEncendida() {
  const quiero = !!st.live && document.visibilityState === 'visible';
  try {
    if (quiero && !bloqueoPantalla && 'wakeLock' in navigator) { bloqueoPantalla = await navigator.wakeLock.request('screen'); bloqueoPantalla.addEventListener('release', () => { bloqueoPantalla = null; }); }
    else if (!quiero && bloqueoPantalla) { const b = bloqueoPantalla; bloqueoPantalla = null; await b.release(); }
  } catch { bloqueoPantalla = null; }
}
/* estados vacíos ilustrados con el muñeco verde */
const vacio = (img, titulo, texto, boton = '', estilo = '') => `<div class="vacio cut" style="${estilo}"><img src="img/vacio-${img}.jpg" alt="" width="88" height="88"><div><b>${titulo}</b><p>${texto}</p>${boton}</div></div>`;
/* pantallas de carga: siluetas de las tarjetas con un brillo mientras llegan los datos */
const esqueleto = (n = 3, grafica = false) => `<div class="esq" role="status" aria-label="Cargando">${grafica ? '<div class="card cut esqc"><i class="sk" style="width:40%;height:12px"></i><i class="sk" style="height:110px;margin-top:10px"></i></div>' : ''}${Array.from({ length: n }, (_, i) => `<div class="card esqc esqf"><i class="sk" style="width:44px;height:44px;flex:none"></i><span style="flex:1;display:flex;flex-direction:column;gap:7px"><i class="sk" style="height:12px;width:${70 - i * 8}%"></i><i class="sk" style="height:10px;width:${45 - i * 5}%"></i></span></div>`).join('')}</div>`;
/* transiciones: la pantalla entra desde el lado hacia el que vas; la ficha crece desde lo que has tocado */
let vistaAnt = null, toque = null;
document.addEventListener('pointerdown', ev => { toque = { x: ev.clientX, y: ev.clientY, t: Date.now() }; }, true);
const vistaActual = () => st.onb ? 'onb' : st.sheet ? 'hoja:' + st.sheet : (st.live && (st.tab === 'entrenar' || st.liveFocus)) ? 'live' : 'tab:' + st.tab;
function animaVista() {
  const v = vistaActual(), ant = vistaAnt; vistaAnt = v;
  if (sinAnimar) { sinAnimar = false; return; }
  if (!ant || ant === v || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scr = $('scr'), hijos = [...scr.children]; let clase;
  if (v.startsWith('hoja:') && !ant.startsWith('hoja:')) clase = 'crece';
  else if (v.startsWith('tab:') && ant.startsWith('tab:')) { const o = k => TABS.findIndex(t => 'tab:' + t[0] === k); clase = o(v) > o(ant) ? 'entraD' : 'entraI'; }
  else clase = v.startsWith('hoja:') ? 'entraD' : 'entraI';
  if (clase === 'crece' && toque && Date.now() - toque.t < 1500) hijos.forEach(h => { const r = h.getBoundingClientRect(); h.style.transformOrigin = `${Math.round(toque.x - r.left)}px ${Math.round(toque.y - r.top)}px`; });
  scr.classList.remove('entraD', 'entraI', 'crece'); void scr.offsetWidth; scr.classList.add(clase);
  clearTimeout(animaVista.t); animaVista.t = setTimeout(() => { scr.classList.remove(clase); hijos.forEach(h => { h.style.transformOrigin = ''; }); }, 450);
}
function render() {
  if (!YO || !ME) return;
  const nuevaPantalla = fotoAnterior();
  $('scr').hidden = false; $('tabs').hidden = false; $('scr').style.paddingBottom = '';
  nav();
  if (st.onb) { $('tabs').hidden = true; $('scr').innerHTML = vOnb(); document.querySelectorAll('.rest,.celeb,.livebar').forEach(x => x.remove()); document.querySelectorAll('.velo,.hoja').forEach(x => x.remove()); if (st.panel) { $('app').insertAdjacentHTML('beforeend', vPanel()); const h = $('hoja'); if (h) swipeCerrar(h); } return; }
  let h;
  if (st.sheet) h = { ficha: () => vFicha(st.exn), buscar: vBuscar, crear: vCrear, ejform: vEjForm, alumno: () => vAlumno(st.alu), perfil: vPerfil, objetivos: vObjetivos, sesion: vSesion, test: vTest, plan: vPlan }[st.sheet]();
  else if (st.live && (st.tab === 'entrenar' || st.liveFocus)) h = vLive();
  else h = { inicio: vInicio, entrenar: vEntrenar, rangos: vRangos, registro: vRegistro, amigos: vAmigos }[st.tab]();
  $('scr').innerHTML = h; if (nuevaPantalla) $('scr').scrollTop = 0;
  document.querySelectorAll('.rest,.celeb,.livebar').forEach(x => x.remove());
  if (st.live && !st.rest && st.tab !== 'entrenar' && !st.sheet) $('app').insertAdjacentHTML('beforeend', `<button class="rest livebar" type="button" data-go="entrenar" style="border:0;width:100%;text-align:left"><span style="flex:1">● Sesión en curso: ${esc(st.live.n)}</span><b style="font-size:16px;min-width:0">VOLVER ›</b></button>`);
  if (st.rest) $('app').insertAdjacentHTML('beforeend', `<div class="rest hexrest" role="timer" aria-label="Descanso">
    <div class="hexd" id="hexd"><svg viewBox="0 0 180 180" aria-hidden="true"><path d="${HEX}" class="hexfondo"/><path d="${HEX}" class="hexaro" id="hexaro" pathLength="420" stroke-dasharray="420"/></svg>
    <div class="hexnum"><b id="rt">${fmtT(st.rest.left)}</b><span>DESCANSO</span></div></div>
    <div class="hexinfo"><span class="hexej">${esc(st.rest.n)}</span><div class="row" style="gap:8px"><button class="btn sm" type="button" data-rest="15">+15 s</button><button class="btn sm" type="button" data-rest="0">Saltar</button></div></div></div>`);
  if (st.rest) pintaDescanso();
  if (st.celeb) $('app').insertAdjacentHTML('beforeend', vCeleb());
  if (st.confirm) $('app').insertAdjacentHTML('beforeend', vConfirm());
  if (st.pregunta) $('app').insertAdjacentHTML('beforeend', vPregunta());
  document.querySelectorAll('.velo,.hoja').forEach(x => x.remove());
  if (st.panel) { $('app').insertAdjacentHTML('beforeend', vPanel()); const h = $('hoja'); if (h) { const f = h.querySelector('[data-empezar],[data-cerrarpanel].btn'); if (f) f.focus({ preventScroll: true }); swipeCerrar(h); } }
  else if (st.logro) { $('app').insertAdjacentHTML('beforeend', vLogro(st.logro)); const h = $('hoja'); if (h) { h.querySelector('[data-cerrarlogro].btn').focus({ preventScroll: true }); swipeCerrar(h); } }
  clearInterval(fotoTimer); const f = document.querySelector('.foto');
  if (f) { let k = 0; fotoTimer = setInterval(() => { k = 1 - k; const im = f.querySelectorAll('img'); im[1].style.opacity = k; f.querySelector('.paso').textContent = k ? 'Final' : 'Inicio'; }, 1200); }
  animaVista(); animaRuedas(); st.sello = null; pantallaEncendida();
  historialSync();
  if (st.live) guardarLive();
}
/* DESLIZAR PARA VOLVER (como en el iPhone) y botón «atrás» de Android */
// Al entrar en una pantalla secundaria se guarda una «foto» de la anterior (su HTML y su scroll):
// es lo que asoma por debajo mientras arrastras. Al soltar se vuelve con el mismo botón «← Volver».
let debajo = {}, sinAnimar = false;
const GESTO_EN = ['ficha', 'buscar', 'objetivos', 'perfil', 'alumno', 'sesion', 'plan']; // no en el editor ni en la sesión: no se pierde nada sin querer
function fotoAnterior() {
  const nueva = vistaActual(), vieja = vistaAnt, scr = $('scr');
  if (!nueva.startsWith('hoja:')) { debajo = {}; return; }
  if (!vieja || vieja === nueva || vieja === 'onb') return;
  if (debajo[vieja] && debajo[vieja].key === nueva) return; // estamos volviendo: la foto de debajo sigue valiendo
  debajo[nueva] = { key: vieja, html: scr.innerHTML, top: scr.scrollTop, pb: scr.style.paddingBottom };
  return true; // pantalla nueva: empieza arriba
}
const gestoPermitido = () => !st.onb && GESTO_EN.includes(st.sheet) && !(st.sheet === 'sesion' && edCambios()) && !st.panel && !st.logro && !st.confirm && !st.pregunta && !st.celeb && !!$('scr').querySelector('.back[data-close]');
function volverAtras(conGesto) {
  const b = $('scr').querySelector('.back[data-close]'); if (!b) return false;
  const foto = debajo[vistaActual()];
  if (conGesto) sinAnimar = true;
  b.click();
  if (conGesto && foto && foto.key === vistaActual()) $('scr').scrollTop = foto.top;
  return true;
}
(function gestoVolver() {
  const BORDE = 24, app = $('app');
  let g = null;
  const W = () => app.clientWidth;
  function prepara() {
    const scr = $('scr'), foto = debajo[vistaActual()];
    const d = document.createElement('div');
    d.className = 'debajo'; d.setAttribute('aria-hidden', 'true'); d.inert = true;
    d.style.cssText = `top:${scr.offsetTop}px;height:${scr.offsetHeight}px`;
    d.innerHTML = `<div class="scr"${foto && foto.pb ? ` style="padding-bottom:${foto.pb}"` : ''}>${foto ? foto.html : ''}</div><i class="sombra"></i>`;
    d.style.visibility = 'hidden'; // se prepara al tocar el borde (lo costoso), antes de que nada se mueva
    scr.before(d); if (foto) d.firstChild.scrollTop = foto.top;
    return d;
  }
  function pinta(dx) {
    const p = Math.min(1, Math.max(0, dx / W()));
    $('scr').style.transform = `translateX(${Math.max(0, dx)}px)`;
    g.d.style.transform = `translateX(${(-30 + 30 * p).toFixed(2)}%)`;
    g.d.lastChild.style.opacity = (0.5 * (1 - p)).toFixed(3);
    if (p >= 0.5 !== g.pasado) { g.pasado = p >= 0.5; if (g.pasado) vibrar('ajuste'); }
  }
  function acaba(volver) {
    const scr = $('scr'), d = g.d; g = null;
    const T = 'transform .28s cubic-bezier(.2,.8,.2,1)';
    scr.style.transition = T; d.style.transition = T; d.lastChild.style.transition = 'opacity .28s';
    requestAnimationFrame(() => {
      scr.style.transform = volver ? `translateX(${W()}px)` : 'translateX(0)';
      d.style.transform = volver ? 'translateX(0)' : 'translateX(-30%)';
      d.lastChild.style.opacity = volver ? '0' : '0.5';
    });
    setTimeout(() => {
      if (volver) volverAtras(true);
      scr.style.transition = scr.style.transform = ''; scr.classList.remove('arrastra'); d.remove();
    }, 290);
  }
  app.addEventListener('touchstart', e => {
    if (g || e.touches.length !== 1 || !gestoPermitido()) return;
    const t = e.touches[0], x = t.clientX - app.getBoundingClientRect().left;
    if (x > BORDE) return;
    g = { x0: t.clientX, y0: t.clientY, activo: false, pasado: false, mov: [[t.clientX, e.timeStamp]], d: prepara() };
  }, { passive: true });
  app.addEventListener('touchmove', e => {
    if (!g) return;
    const t = e.touches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0;
    if (!g.activo) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g.d.remove(); g = null; return; } // es scroll vertical
      if (dx < 8 || dx < Math.abs(dy)) return;
      g.activo = true; g.d.style.visibility = ''; $('scr').classList.add('arrastra');
    }
    e.preventDefault();
    g.mov.push([t.clientX, e.timeStamp]); if (g.mov.length > 6) g.mov.shift();
    g.dx = dx; pinta(dx);
  }, { passive: false });
  const fin = e => {
    if (!g) return;
    if (!g.activo) { g.d.remove(); g = null; return; }
    const m = g.mov, v = m.length > 1 ? (m[m.length - 1][0] - m[0][0]) / Math.max(1, m[m.length - 1][1] - m[0][1]) : 0; // px/ms
    acaba(e.type === 'touchend' && (g.dx > W() * 0.5 || (v > 0.45 && g.dx > 40)));
  };
  app.addEventListener('touchend', fin); app.addEventListener('touchcancel', fin);
})();
// «Atrás» del sistema (Android, y el gesto de Safari en el navegador): una entrada de historial mientras hay algo abierto
let enHistorial = false, ignoraPop = false;
try { if (history.state && history.state.vynt) history.replaceState(null, ''); } catch { }
function historialSync() {
  const quiero = !!(st.sheet || st.panel || st.logro || st.pregunta) && !st.onb;
  try {
    if (quiero && !enHistorial) { history.pushState({ vynt: 1 }, ''); enHistorial = true; }
    else if (!quiero && enHistorial) { enHistorial = false; ignoraPop = true; history.back(); }
  } catch { }
}
addEventListener('popstate', () => {
  if (ignoraPop) { ignoraPop = false; return; }
  enHistorial = false;
  const q = s => document.querySelector(s);
  if (st.pregunta) { st.pregunta = null; render(); historialSync(); return; }
  if (st.confirm || st.celeb) { historialSync(); return; }
  if (st.panel && q('[data-cerrarpanel]')) { q('[data-cerrarpanel]').click(); }
  else if (st.logro && q('[data-cerrarlogro]')) { q('[data-cerrarlogro]').click(); }
  else if (st.sheet && !(GESTO_EN.includes(st.sheet) && volverAtras(false))) { toast('Usa «Cancelar» o «Guardar» para salir'); }
  historialSync();
});

function swipeCerrar(h) {
  let y0 = null;
  h.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  h.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) h.style.transform = `translateY(${dy}px)`; }, { passive: true });
  h.addEventListener('touchend', e => { const dy = (e.changedTouches[0].clientY - (y0 ?? 0)); y0 = null; if (dy > 70) { st.logro = null; st.panel = null; render(); } else h.style.transform = ''; });
}
function renderKeep(id) { const el = $(id); const pos = el ? el.selectionStart : null; render(); const n = $(id); if (n && pos != null) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { } } }
const fmtT = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/* números de marcador: cada cifra rueda desde su valor anterior */
const PREV_RUEDA = {};
function rueda(k, n, desde) {
  const txt = fmt(n), old = PREV_RUEDA[k] ?? (desde !== undefined ? fmt(desde) : txt);
  const ch = [...txt], oc = [...old], off = oc.length - ch.length;
  const cols = ch.map((c, i) => {
    if (!/[0-9]/.test(c)) return `<span>${c}</span>`;
    const o = oc[i + off]; const d0 = /[0-9]/.test(o || '') ? +o : 0;
    return `<span class="col"><span class="pila" data-d="${c}" style="transform:translateY(-${d0 * 10}%)">${'0123456789'.split('').map(x => `<span>${x}</span>`).join('')}</span></span>`;
  }).join('');
  return `<span class="rueda" data-k="${k}" data-v="${txt}"><span class="vh">${txt}</span><span aria-hidden="true">${cols}</span></span>`;
}
function animaRuedas() {
  const els = document.querySelectorAll('.rueda'); if (!els.length) return;
  requestAnimationFrame(() => requestAnimationFrame(() => els.forEach(el => {
    el.querySelectorAll('.pila').forEach(p => { p.style.transform = `translateY(-${+p.dataset.d * 10}%)`; });
    PREV_RUEDA[el.dataset.k] = el.dataset.v;
  })));
}
const volLive = L => { const pc = +ME.peso_corporal_kg > 0 ? +ME.peso_corporal_kg : pesoRef(ME.genero); return L.items.reduce((a, it) => a + it.sets.filter(x => x.done && x.tipo === 'E').reduce((b, x) => b + cargaSerie({ ...x, ex: it.n }, pc), 0), 0); };
const seriesLive = L => L.items.reduce((a, it) => a + it.sets.filter(x => x.done && x.tipo === 'E').length, 0);
/* vibración: Android la tiene; iPhone (Safari) no deja vibrar a las webs, así que allí no hace nada */
const VIB_KEY = 'vynt_vibrar';
const PATRONES = { serie: 18, record: [30, 60, 30], rango: [60, 40, 120], fin: [200, 100, 200], ajuste: 8 };
const vibraOn = () => lsGet(VIB_KEY) !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function vibrar(tipo) { try { if (vibraOn() && navigator.vibrate) navigator.vibrate(PATRONES[tipo] || 15); } catch { } }
/* ajuste rápido del peso con ‹ ›: el salto depende del material; mantener pulsado acelera */
const pasoPeso = n => ({ 'Mancuernas': 2, 'Kettlebell': 2, 'Máquina': 5, 'Polea': 5 })[(EX[n] || {}).eq] ?? 2.5;
const pctRM = (it, w) => it.rm && it.rm.v > 0 && +w > 0 ? `${Math.round(+w / it.rm.v * 100)} % del RM` : '';
const pintaPct = (i, j) => { const it = st.live && st.live.items[i], el = document.querySelector(`[data-pct="${i}:${j}"]`); if (it && el) el.textContent = pctRM(it, it.sets[j].w); };
function ajustaPeso(ij3) {
  const [i, j, sg] = ij3.split(':').map(Number), it = st.live && st.live.items[i]; if (!it || !it.sets[j]) return;
  const p = pasoPeso(it.n), w = Math.max(0, Math.round(((+it.sets[j].w || 0) + sg * p) * 100) / 100);
  if (w === +it.sets[j].w) return;
  it.sets[j].w = w; guardarLive(); vibrar('ajuste');
  const inp = document.querySelector(`[data-w="${i}:${j}"]`); if (inp) inp.value = w;
  pintaPct(i, j);
}
let ajusteT = null;
const paraAjuste = () => { clearTimeout(ajusteT); ajusteT = null; };
document.addEventListener('pointerdown', ev => {
  const b = ev.target.closest('[data-aj]'); if (!b) return;
  ev.preventDefault(); ajustaPeso(b.dataset.aj); let n = 0;
  const repite = () => { ajustaPeso(b.dataset.aj); n++; ajusteT = setTimeout(repite, n < 5 ? 160 : 70); };
  paraAjuste(); ajusteT = setTimeout(repite, 450);
});
['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(e => window.addEventListener(e, paraAjuste));
document.addEventListener('pointerout', ev => { if (ev.target.closest && ev.target.closest('[data-aj]')) paraAjuste(); });
const HEX = 'M120.3,37.5 L150.6,55 L150.6,125 L90,160 L29.4,125 L29.4,55 L90,20 Z'; // empieza a mitad de un lado para que el hexágono quede cerrado sin muesca
function pintaDescanso() { // el hexágono se vacía lado a lado; en los últimos 10 s cambia de color y en los 3 últimos vibra
  const r = st.rest; if (!r) return; const aro = $('hexaro'), caja = $('hexd'), num = $('rt');
  if (num) num.textContent = fmtT(r.left);
  if (aro) aro.style.strokeDashoffset = String(Math.round(420 * (1 - r.left / Math.max(1, r.tot))));
  if (caja) { caja.classList.toggle('fin', r.left <= 10); caja.classList.toggle('tiembla', r.left > 0 && r.left <= 3); }
}
function startRest(n, sec) {
  if (!sec) { render(); return; }
  st.rest = { n, left: sec, tot: sec, fin: Date.now() + sec * 1000 }; clearInterval(restTimer);
  restTimer = setInterval(() => {
    if (!st.rest) { clearInterval(restTimer); return; }
    st.rest.left = Math.max(0, Math.round((st.rest.fin - Date.now()) / 1000));
    if (st.rest.left <= 0) { st.rest = null; clearInterval(restTimer); vibrar('fin'); toast('¡A por la siguiente serie!'); render(); }
    else pintaDescanso();
  }, 500);
  render();
}
let toastT = null, deshacerFn = null;
function toast(t, deshacer) {
  document.querySelectorAll('.toast').forEach(x => x.remove()); clearTimeout(toastT); deshacerFn = deshacer || null;
  $('app').insertAdjacentHTML('beforeend', `<div class="toast${deshacer ? ' conundo' : ''}" role="status"><span>${esc(t)}</span>${deshacer ? '<button class="undo" type="button" data-deshacer>Deshacer</button>' : ''}</div>`);
  toastT = setTimeout(() => { document.querySelectorAll('.toast').forEach(x => x.remove()); deshacerFn = null; }, deshacer ? 5000 : 2800);
}

/* eventos */
document.addEventListener('click', async ev => {
  { const b = ev.target.closest && ev.target.closest('[data-aj]'); if (b) { if (ev.detail === 0) ajustaPeso(b.dataset.aj); return; } }
  const b = ev.target.closest('button,[data-m],[data-cerrarlogro],[data-cerrarpanel],[data-verses]'); if (!b) return; const d = b.dataset;
  if (d.auth) { st.auth = d.auth; showAuth(); return; }
  if (d.verpass !== undefined) { const i = b.parentElement.querySelector('input'); const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver'; b.setAttribute('aria-label', v ? 'Ocultar contraseña' : 'Mostrar contraseña'); return; }

  if (!YO) return;
  if (d.logro) { st.logro = d.logro; render(); return; }
  if (d.cerrarpanel !== undefined) { if (st.panel && st.panel.tipo === 'consentimiento') return; st.panel = null; render(); return; }
  if (d.borrarcuenta !== undefined) { st.panel = { tipo: 'borrar' }; render(); return; }
  if (d.confirmaborrar !== undefined) {
    if (sinRed()) return;
    if (($('confborrar').value || '').trim().toUpperCase() !== 'BORRAR') { $('bmsg').textContent = 'Escribe BORRAR para confirmar.'; return; }
    b.disabled = true; const { error } = await sb.rpc('borrar_mi_cuenta');
    if (error) { $('bmsg').textContent = 'No se pudo borrar la cuenta. Inténtalo otra vez.'; b.disabled = false; return; }
    lsSet(LIVE_KEY(), null); st.panel = null; await sb.auth.signOut(); toast('Tu cuenta se ha borrado'); return;
  }
  if (d.exportar !== undefined) { exportarDatos(b); return; }
  if (d.compartirvynt !== undefined) { compartirVynt(); return; }
  if (d.salirtodo !== undefined) { await sb.auth.signOut({ scope: 'global' }); return; }
  if (d.aceptoconsent !== undefined) {
    if (sinRed()) return;
    const f = new Date().toISOString(); const { error } = await sb.from('usuario').update({ fecha_consentimiento: f }).eq('id_usuario', YO);
    if (error) { toast('No se pudo guardar. Inténtalo otra vez.'); return; } ME.fecha_consentimiento = f; st.panel = null; if (debeVerBienvenida() && !st.live) abrirBienvenida(); render(); return;
  }
  if (d.noconsent !== undefined) { st.panel = null; await sb.auth.signOut(); return; }
  if (d.informe !== undefined) { generarInforme(b); return; }
  if (d.comentar) { st.panel = { tipo: 'comentar', sid: +d.comentar, alu: st.alu }; render(); setTimeout(() => $('comtxt')?.focus(), 50); return; }
  if (d.sugcom) { const t = $('comtxt'); if (t) { t.value = (t.value.trim() ? t.value.trim() + ' ' : '') + d.sugcom; t.value = t.value.slice(0, 500); st.panel.txt = t.value; $('comcnt').textContent = t.value.length + '/500'; t.focus(); } return; }
  if (d.enviarcom !== undefined) { enviarComentario(b); return; }
  if (d.borrarcom) { borrarComentario(st.alu, +d.borrarcom); return; }
  if (d.irent !== undefined) { st.tab = 'entrenar'; st.seg = 'ent'; st.sheet = null; render(); $('scr').scrollTop = 0; return; }
  if (d.invitar) { accionEntrena('invitar_alumno', { p_alumno: d.invitar }, 'Invitación enviada'); return; }
  if (d.terminar) { st.panel = { tipo: 'terminar', id: d.terminar }; render(); return; }
  if (d.confirmaterminar !== undefined) {
    const p = st.panel; st.panel = null;
    if (p.tipo === 'dejarentrenar') { if (sinRed()) { render(); return; } const { error } = await sb.from('usuario').update({ es_entrenador: false }).eq('id_usuario', YO); if (error) { toast('No se pudo guardar.'); render(); return; } ME.es_entrenador = false; if (st.feed === 'alu') st.feed = 'act'; await cargarVinculos(); render(); toast('Has dejado de ser entrenador/a'); return; }
    const fueAlumno = st.sheet === 'alumno' && st.alu === p.id;
    if (await accionEntrena('terminar_entrena', { p_otro: p.id }, 'Vínculo terminado') && fueAlumno) { st.sheet = null; render(); }
    return;
  }
  if (d.verinvent) { st.panel = { tipo: 'invent', id: d.verinvent }; render(); return; }
  if (d.aceptarent) { const perm = !!$('permisoinv')?.checked; st.panel = null; if (await accionEntrena('responder_entrenador', { p_entrenador: d.aceptarent, p_aceptar: true, p_permiso: perm }, 'Ya tienes entrenador/a')) await guardarLogros(); return; }
  if (d.rechazarent) { st.panel = null; accionEntrena('responder_entrenador', { p_entrenador: d.rechazarent, p_aceptar: false, p_permiso: false }, 'Invitación rechazada'); return; }
  if (d.alumno) { st.sheet = 'alumno'; st.alu = d.alumno; render(); $('scr').scrollTop = 0; return; }
  if (d.informealu) { informeAlumno(d.informealu, b); return; }
  if (d.onb !== undefined) { abrirBienvenida(); st.sheet = null; render(); $('scr').scrollTop = 0; return; }
  if (st.onb) {
    if (d.onbsaltar !== undefined || d.onbfin !== undefined) { cerrarBienvenida(); return; }
    if (d.onbpaso) { st.onb.paso = +d.onbpaso; render(); $('scr').scrollTop = 0; return; }
    if (d.onbmapa) { const f = $('fonb'); const k = f ? Object.fromEntries(new FormData(f)) : null; st.onb.mapa = d.onbmapa; render(); if (k) { const n = $('fonb'); n.genero.value = k.genero; n.peso.value = k.peso; n.nac.value = k.nac; } return; }
    if (d.onbobj) { st.onb.obj = +d.onbobj; lsSet(OBJ_KEY(), st.onb.obj); render(); return; }
    if (d.onbexp) { st.onb.exp = d.onbexp; render(); return; }
    if (d.onbtest !== undefined) { guardarTest(b); return; }
    if (d.onbempezar) { const p = VYNT_PL.find(x => x.id === +d.onbempezar); const oid = st.onb.obj; cerrarBienvenida(); st.tab = 'entrenar'; st.panel = { tipo: 'empezar', p, o: oid }; render(); return; }
    if (d.onbdatos !== undefined) {
      if (sinRed()) return;
      const f = $('fonb'), fd = new FormData(f), g = k => String(fd.get(k) || '').trim(), msg = $('omsg');
      const peso = g('peso') ? +g('peso') : null;
      if (peso != null && !(peso >= 20 && peso <= 300)) { msg.className = 'msg e'; msg.textContent = 'Escribe un peso entre 20 y 300 kg.'; return; }
      const nac = g('nac') || null, ed = nac ? edadEn(nac, Date.now()) : null;
      if (nac && !(ed >= 14 && ed <= 100)) { msg.className = 'msg e'; msg.textContent = 'Revisa la fecha de nacimiento.'; return; }
      const upd = { genero: g('genero') || null, peso_corporal_kg: peso, fecha_nacimiento: nac, mapa_muscular: st.onb.mapa };
      b.disabled = true; const { error } = await sb.from('usuario').update(upd).eq('id_usuario', YO); b.disabled = false;
      if (error) { msg.className = 'msg e'; msg.textContent = 'No se pudo guardar. Inténtalo otra vez.'; return; }
      Object.assign(ME, upd); UID[YO].g = ME.genero; UID[YO].mapa = ME.mapa_muscular; st.onb.paso = 2; render(); $('scr').scrollTop = 0; return;
    }
  }
  if (d.ayuda) { st.panel = { tipo: d.ayuda }; render(); return; }
  if (d.objref) { st.objRef = +d.objref; render(); return; }
  if (d.porque) { st.panel = { tipo: 'porque', que: d.porque }; render(); return; }
  if (d.aplicaprog !== undefined) { const it = st.live.items[+d.aplicaprog]; it.sets.forEach(x => { if (x.tipo === 'E' && !x.done) x.w = it.prog.w; }); it.progAplicada = true; render(); return; }
  if (d.calent !== undefined) { if (anadirCalentamiento(st.live.items[+d.calent])) toast('Series de aproximación añadidas'); render(); return; }
  if (d.pobj) { st.panel.o = +d.pobj; render(); return; }
  if (d.empezar !== undefined) { const p = st.panel; startLive(p.p, p.o); return; }
  if (d.dobj) { draft.n = $('pn').value; draft.o = +d.dobj; render(); return; }
  if (d.aplicarobj !== undefined) { draft.n = $('pn').value; const o = objDe(draft.o); draft.e.forEach(x => { x.s = o.s; x.r = repsObj(o); x.d = o.desc; }); render(); toast(`Aplicado: ${o.s} × ${repsObj(o)}, ${o.desc} s de descanso`); return; }
  if (d.open === 'objetivos') { st.sheet = 'objetivos'; render(); $('scr').scrollTop = 0; return; }
  if (d.cerrarlogro !== undefined) { st.logro = null; render(); return; }
  if (d.tab) { st.logro = null; st.panel = null; go(d.tab); return; }
  if (d.go) { go(d.go); return; }
  if (d.who) { st.who = d.who; st.mus = null; render(); return; }
  if (st.sheet === 'ejform' && ejd) {
    if (d.m && b.closest('.tap')) { leerFormEj(); const m = d.m; if (!ejd.p) { ejd.p = m; ejd.s = ejd.s.filter(x => x !== m); } else if (m === ejd.p) { ejd.p = null; ejd.base = ''; } else if (ejd.s.includes(m)) ejd.s = ejd.s.filter(x => x !== m); else if (ejd.s.length < 6) ejd.s.push(m); else toast('Máximo 6 músculos secundarios.'); render(); return; }
    if (d.ejtipo) { leerFormEj(); ejd.t = d.ejtipo; render(); return; }
    if (d.cancelej !== undefined) { const v = ejd.volver, n = ejd.exn; ejd = null; st.sheet = v || 'buscar'; if (v === 'ficha') st.exn = n; render(); return; }
    if (d.guardarej !== undefined) { guardarEj(); return; }
  }
  if (d.crearej !== undefined) { if (abrirFormEj()) { render(); $('scr').scrollTop = 0; } return; }
  if (d.editej) { if (abrirFormEj(d.editej)) { render(); $('scr').scrollTop = 0; } return; }
  if (d.borrarej !== undefined) { if (st.live) { toast('Termina la sesión en curso para borrar ejercicios.'); return; } const id = +d.borrarej || ejd?.id; if (!EXID[id]) return; if (st.sheet === 'ejform') leerFormEj(); st.panel = { tipo: 'borrarej', id }; render(); return; }
  if (d.confirmaborrarej !== undefined) { borrarEj(st.panel.id); return; }
  if (d.bmios !== undefined) { bq.mios = !bq.mios; render(); return; }
  if (d.m && b.closest('.tap')) { if (st.tab === 'inicio' && !st.sheet) { st.musSem = st.musSem === d.m ? null : d.m; } else st.mus = st.mus === d.m ? null : d.m; render(); return; }
  if (d.mus !== undefined) { st.mus = null; render(); return; }
  if (d.ex) { // ficha del ejercicio; las progresiones se apilan para que «Volver» deshaga el camino
    if (st.sheet === 'ficha') st.fichaPila = [...(st.fichaPila || []), st.exn];
    else { st.fichaPila = []; st.prevSheet = st.sheet; st.vueltaScroll = $('scr').scrollTop; }
    st.sheet = 'ficha'; st.exn = d.ex; render(); $('scr').scrollTop = 0; return;
  }
  if (d.nuevotest !== undefined) { nuevoTest(d.nuevotest || null); return; }
  if (d.tstmet) { tst.met = d.tstmet; render(); return; }
  if (d.tstempezar !== undefined) { empezarTest(); return; }
  if (d.tstcal) { tst.cal[+d.tstcal] = !tst.cal[+d.tstcal]; vibrar('ajuste'); render(); return; }
  if (d.tstok) { marcarIntento(d.tstok); return; }
  if (d.tstguardar !== undefined) { guardarTestRM(); return; }
  if (d.close !== undefined && st.sheet === 'test' && tst && tst.fase === 'hacer' && !tst.guardando) { st.pregunta = { t: '¿Dejar el test?', d: 'No se guardará nada de este test.', no: 'Seguir con el test', si: 'Dejarlo', fn: () => { tst = null; st.sheet = null; render(); } }; render(); return; }
  if (d.quien) { st.panel = { tipo: 'likes', id: +d.quien }; render(); return; }
  if (d.verplan) { abrirPlan(d.verplan); return; }
  if (d.nuevoplan) { if (planActivo(d.nuevoplan)) { abrirPlan(d.nuevoplan); return; } st.planVuelta = st.sheet === 'plan' ? 'detalle' : null; nuevoPlan(d.nuevoplan); return; }
  if (pd && st.sheet === 'plan') {
    const y = $('scr').scrollTop, re = () => { render(); $('scr').scrollTop = y; };
    if (d.pdtipo) { pd.tipo = d.pdtipo; pd.bloques = null; pd.err = ''; re(); return; }
    if (d.pdmod) { pd.modelo = d.pdmod; pd.bloques = null; re(); return; }
    if (d.pdobj) { pd.gobj = +d.pdobj; pd.bloques = null; re(); return; }
    if (d.pdprop) { pd.fin = ymd(new Date(hoy0() + +d.pdprop * 7 * DAY)); pd.bloques = null; re(); return; }
    if (d.pdsem) { const [i, k] = d.pdsem.split(':').map(Number), b = pdBloques()[i]; b.sem = Math.max(3, Math.min(6, b.sem + k)); pd.fin = ymd(new Date(hoy0() + semanasPlan({ bloques: pd.bloques }) * 7 * DAY)); re(); return; }
    if (d.guardaplan !== undefined) { guardarPlan(); return; }
  }
  if (d.cierraplan) { const e = d.cierraplan; if (e === 'Cancelado') { st.pregunta = { t: '¿Dejar este plan?', d: 'Se guardará como no terminado y tus sesiones dejarán de seguirlo. Las sesiones hechas no se borran.', no: 'Seguir con el plan', si: 'Dejarlo', fn: () => cerrarPlan('Cancelado') }; render(); return; } cerrarPlan(e); return; }
  if (d.plantest !== undefined) { const p = planActivo(); if (p && p.ex) nuevoTest(p.ex); return; }
  if (d.verses) { abrirSesion(+d.verses); return; }
  if (d.edser) { ed.abierta = ed.abierta === d.edser ? null : d.edser; render(); return; }
  if (d.edaj) { const [i, j, sg] = d.edaj.split(':').map(Number), x = ed.items[i].sets[j]; x.w = Math.max(0, Math.round((x.w + sg * pasoPeso(ed.items[i].ex)) * 100) / 100); vibrar('ajuste'); render(); return; }
  if (d.borser) { const [i, j] = ij(d.borser), x = ed.items[i].sets[j]; x.del = !x.del; if (ed.abierta === d.borser) ed.abierta = null; render(); if (x.del) toast(`Serie ${j + 1} quitada · se borra al guardar`, () => { x.del = false; }); return; }
  if (d.edguardar !== undefined) { guardarSesionEditada(); return; }
  if (d.edborrar !== undefined) { preguntaBorrarSesion(); return; }
  if (d.borrapl) { preguntaBorrarPlantilla(+d.borrapl); return; }
  if (d.preg) { const p = st.pregunta; st.pregunta = null; if (d.preg === 'si' && p && p.fn) { p.fn(); return; } render(); return; }
  if (d.close !== undefined && st.sheet === 'sesion' && edCambios()) { st.pregunta = { t: '¿Descartar los cambios?', d: 'Has corregido o quitado series sin guardar.', no: 'Seguir editando', si: 'Descartar', fn: () => { ed = null; st.sheet = null; render(); } }; render(); return; }
  if (d.close !== undefined && st.sheet === 'plan') {
    if (pd) { pd = null; if (st.planVuelta === 'detalle') { render(); return; } }
    if (st.planU && st.planU !== YO && ALUS[st.planU]) { st.alu = st.planU; st.sheet = 'alumno'; render(); return; }
    st.sheet = null; render(); return;
  }
  if (d.close !== undefined && st.sheet === 'ficha' && st.fichaPila && st.fichaPila.length) { st.exn = st.fichaPila.pop(); render(); $('scr').scrollTop = 0; return; }
  if (d.close !== undefined && st.sheet === 'ficha' && !st.prevSheet) { st.sheet = null; const y = st.vueltaScroll || 0; render(); $('scr').scrollTop = y; return; }
  if (d.close !== undefined) { if (st.sheet === 'ficha' && st.prevSheet) { st.sheet = st.prevSheet; st.prevSheet = null; const y = st.vueltaScroll || 0; render(); $('scr').scrollTop = y; return; } else if (st.sheet === 'buscar' && bq.pick === 'plant') { st.sheet = 'crear'; bq.pick = null; } else if (st.sheet === 'crear' && draft && draft.al) { st.alu = draft.al; st.sheet = 'alumno'; } else { st.sheet = null; bq.pick = null; } render(); return; }
  if (d.seg) { st.seg = d.seg; render(); return; }
  if (d.open === 'buscar') { bq.pick = null; st.prevSheet = null; st.sheet = 'buscar'; render(); return; }
  if (d.open === 'perfil') { st.mapaDraft = null; st.sheet = 'perfil'; render(); return; }
  if (d.mapa) { const f = $('fperfil'); const keep = f ? Object.fromEntries(new FormData(f)) : null; st.mapaDraft = d.mapa; render(); if (keep) { const n = $('fperfil'); [...n.elements].forEach(el => { if (!el.name) return; if (el.type === 'checkbox') el.checked = el.name in keep; else if (el.name in keep) el.value = keep[el.name]; }); } return; }
  if (d.open === 'crear') { draft = { n: '', e: [], id: null, o: objDe().id }; st.sheet = 'crear'; render(); return; }
  if (d.open === 'pick') { draft.n = $('pn').value; bq.pick = 'plant'; st.sheet = 'buscar'; render(); $('scr').scrollTop = 0; return; }
  if (d.open === 'pickLive') { bq.pick = 'live'; st.sheet = 'buscar'; render(); $('scr').scrollTop = 0; return; }
  if (d.add) { const e = EX[d.add]; if (bq.pick === 'plant') { const o = objDe(draft.o); draft.e.push({ n: e.n, s: o.s, r: repsObj(o), d: o.desc }); st.sheet = 'crear'; } else { const o = objDe(st.live.obj); st.live.items.push(itemDe(e.n, o.s, repsObj(o), o.desc, o)); st.sheet = null; } bq.pick = null; render(); return; }
  if (d.bg !== undefined) { bq.g = d.bg; render(); return; }
  if (d.nuevaasig) { draft = { n: '', e: [], id: null, o: objDe().id, al: d.nuevaasig }; st.sheet = 'crear'; render(); $('scr').scrollTop = 0; return; }
  if (d.editasig) { const p = ASIG.find(x => x.id === +d.editasig); if (!p) return; draft = { n: p.n, e: p.e.map(x => ({ ...x })), id: p.id, o: p.o, al: p.al }; st.sheet = 'crear'; render(); $('scr').scrollTop = 0; return; }
  if (d.edit !== undefined) { const p = MINE[+d.edit]; draft = { n: p.n, e: p.e.map(x => ({ ...x })), id: p.id, o: p.o }; st.sheet = 'crear'; render(); return; }
  if (d.rm !== undefined) { draft.n = $('pn').value; draft.e.splice(+d.rm, 1); render(); return; }
  if (d.save !== undefined) {
    draft.n = $('pn').value.trim(); if (!draft.n) { $('perr').textContent = 'Ponle un nombre a la plantilla.'; return; } if (!draft.e.length) { $('perr').textContent = 'Añade al menos un ejercicio.'; return; }
    st.busy = true; render();
    try { await guardarPlantilla(); if (draft.al) { st.alu = draft.al; st.sheet = 'alumno'; toast('Rutina asignada'); } else { st.sheet = null; st.seg = 'mias'; toast('Plantilla guardada'); } } catch (e) { console.error(e); toast(String(e.message || '').includes('VYNT_PROPIOS') ? 'Las rutinas para alumnos solo pueden llevar ejercicios del catálogo.' : 'No se pudo guardar la plantilla.'); }
    st.busy = false; render(); return;
  }
  if (d.delpl !== undefined) { if (draft && draft.id != null) preguntaBorrarPlantilla(draft.id); return; }
  if (d.delpl_viejo !== undefined) {
    if (sinRed()) return;
    const { error } = await sb.from('plantilla').delete().eq('id_plantilla', draft.id);
    if (error) { toast(error.code === '23503' ? (draft.al ? 'Tu alumno ya la ha usado: no se puede borrar, pero puedes editarla.' : 'No se puede borrar: ya tiene sesiones registradas.') : 'No se pudo borrar.'); return; }
    await recargarPlantillas(); if (draft.al) { st.alu = draft.al; st.sheet = 'alumno'; } else st.sheet = null; toast('Plantilla borrada'); render(); return;
  }
  if (d.start) { const [k, i] = d.start.split(':'); const p = k === 'vynt' ? VYNT_PL[+i] : k === 'ent' ? DE_ENT[+i] : MINE[+i]; const ph = planHoy(); st.panel = { tipo: 'empezar', p, o: ph ? ph.obj.id : p.o }; render(); return; }
  if (d.libre !== undefined) { const ph = planHoy(); st.panel = { tipo: 'empezar', p: null, o: ph ? ph.obj.id : objDe().id }; render(); return; }
  if (d.tipo) { const [i, j] = ij(d.tipo); const s = st.live.items[i].sets[j]; s.tipo = s.tipo === 'C' ? 'E' : 'C'; render(); return; }
  if (d.addset !== undefined) { const it = st.live.items[+d.addset]; const l = it.sets[it.sets.length - 1] || { w: 0, r: 10 }; it.sets.push({ w: l.w, r: l.r, tipo: 'E', rpe: '', done: false }); render(); return; }
  if (d.deshacer !== undefined) { const f = deshacerFn; deshacerFn = null; document.querySelectorAll('.toast').forEach(x => x.remove()); if (f) { f(); render(); } return; }
  if (d.delset) { const [i, j] = ij(d.delset), it = st.live.items[i], [s0] = it.sets.splice(j, 1); render(); toast(`Serie ${j + 1} quitada`, () => { if (st.live && st.live.items.includes(it)) it.sets.splice(j, 0, s0); }); return; }
  if (d.rmit !== undefined) { const k = +d.rmit, L = st.live, [it] = L.items.splice(k, 1); render(); toast(`${it.n} quitado de la sesión`, () => { if (st.live === L) L.items.splice(k, 0, it); }); return; }
  if (d.done) {
    const [i, j] = ij(d.done); const it = st.live.items[i], s = it.sets[j]; s.done = !s.done;
    if (s.done) { st.sello = d.done; const v = e1(+s.w, +s.r); if (s.tipo === 'E' && s.w > 0 && v > it.best) { it.best = v; vibrar('record'); toast(`📈 Nuevo récord en ${it.n}: ${kg(v)}`); } else vibrar('serie'); startRest(it.n, it.d); return; }
    render(); return;
  }
  if (d.story !== undefined) { compartirStory(); return; }
  if (d.calmes !== undefined) { st.calMes = Math.min(0, (st.calMes || 0) + +d.calmes); st.calDia = null; render(); return; }
  if (d.caldia) { st.calDia = d.caldia; render(); return; }
  if (d.rest !== undefined) { if (+d.rest === 0) st.rest = null; else { st.rest.fin += 15000; st.rest.left += 15; st.rest.tot = Math.max(st.rest.tot, st.rest.left); } render(); return; }
  if (d.finish !== undefined) { if (!st.busy) finishLive(); return; }
  if (d.discard !== undefined) { st.pendingStart = undefined; if (confirmarDescartar()) { st.live = null; st.rest = null; guardarLive(); render(); } return; }
  if (d.confirm) { st.confirm = false; if (d.confirm === 'si') { st.live = null; st.rest = null; guardarLive(); if (st.pendingStart !== undefined) { const p = st.pendingStart; st.pendingStart = undefined; startLive(p); return; } } render(); return; }
  if (d.celeb !== undefined) { st.celeb = null; st.tab = 'inicio'; render(); $('scr').scrollTop = 0; return; }
  if (d.like) {
    const s = S.find(x => x.id === +d.like); if (!s || sinRed()) return; const had = s.likes.has(YO);
    had ? s.likes.delete(YO) : s.likes.add(YO); LIKES_DADOS += had ? -1 : 1; render();
    const res = had ? await sb.from('le_gusta').delete().eq('id_usuario', YO).eq('id_sesion', s.id) : await sb.from('le_gusta').insert({ id_usuario: YO, id_sesion: s.id });
    if (res.error) { had ? s.likes.add(YO) : s.likes.delete(YO); LIKES_DADOS += had ? 1 : -1; toast('No se pudo guardar el me gusta.'); render(); }
    else if (!had) { const nl = await guardarLogros(); if (nl.length) { toast(`🏅 Logro: ${nl.join(', ')}`); render(); } }
    return;
  }
  if (d.map) { st.panel = null; st.who = d.map; st.mus = null; go('rangos'); return; }
  if (d.feed) { st.feed = d.feed; render(); return; }
  if (d.rby) { st.rankBy = d.rby; render(); return; }
  if (d.pedir) { amistad('pedir', d.pedir); return; }
  if (d.aceptar) { amistad('aceptar', d.aceptar); return; }
  if (d.quitar) { amistad('quitar', d.quitar); return; }
  if (d.salir !== undefined) { await sb.auth.signOut(); return; }
});
document.addEventListener('input', ev => {
  const od = ev.target.dataset || {};
  if (st.onb && (od.onbw || od.onbr)) {
    const n = od.onbw || od.onbr, x = st.onb.test[n] ||= {}; if (od.onbw) x.w = ev.target.value; else x.r = ev.target.value;
    const t = testFila(n), el = document.querySelector(`[data-onbres="${CSS.escape(n)}"]`); if (el) el.innerHTML = t ? `${t.txt} ${rk(t.o)}` : (x.r && (+x.r > 10 || +x.r < 1) ? '<span style="color:var(--oro)">Usa una serie de 1 a 10 repeticiones.</span>' : '');
    const hay = TEST_EJ.some(k => testFila(k)), btn = document.querySelector('.onbpie .btn.pri');
    if (btn) { btn.textContent = hay ? 'Guardar y ver mis rangos' : 'Saltar este paso'; if (hay) { btn.removeAttribute('data-onbpaso'); btn.setAttribute('data-onbtest', ''); } else { btn.removeAttribute('data-onbtest'); btn.setAttribute('data-onbpaso', '5'); } }
    return;
  }
  const t = ev.target, d = t.dataset;
  if (t.id === 'q') { bq.q = t.value; renderKeep('q'); return; }
  if (t.name === 'pass' && t.closest('form')?.querySelector('.fuerza')) { pintarFuerza(t); return; }
  if (t.id === 'qa') { fa.q = t.value; buscarAmigos(); renderKeep('qa'); return; }
  if (t.id === 'qal') { fal.q = t.value; buscarAlumnos(); renderKeep('qal'); return; }
  if (t.id === 'comtxt') { if (st.panel) st.panel.txt = t.value; const c = $('comcnt'); if (c) c.textContent = t.value.length + '/500'; return; }
  if (d.ew) { const [i, j] = ij(d.ew); ed.items[i].sets[j].w = Math.max(0, +String(t.value).replace(',', '.') || 0); marcaCambio(); return; }
  if (d.er) { const [i, j] = ij(d.er); ed.items[i].sets[j].r = Math.max(1, Math.min(100, Math.round(+t.value) || 1)); marcaCambio(); return; }
  if (d.w) { const [i, j] = ij(d.w); st.live.items[i].sets[j].w = Math.max(0, +String(t.value).replace(',', '.') || 0); guardarLive(); pintaPct(i, j); return; }
  if (t.id === 'pdv0' || t.id === 'pdmeta') { pd[t.id === 'pdv0' ? 'v0' : 'meta'] = Math.max(0, +String(t.value).replace(',', '.') || 0); pd.err = ''; const v = $('pdviab'); if (v) v.innerHTML = viabilidad(); return; }
  if (d.tstw !== undefined) { tst.w = Math.max(0, +String(t.value).replace(',', '.') || 0); pintaTest(); return; }
  if (d.tstr !== undefined) { tst.r = Math.max(1, Math.round(+t.value) || 1); pintaTest(); return; }
  if (d.tstref !== undefined) { tst.ref = Math.max(0, +String(t.value).replace(',', '.') || 0); pintaCal(); return; }
  if (d.tstiw) { tst.ints[+d.tstiw].w = Math.max(0, +String(t.value).replace(',', '.') || 0); pintaTest(); return; }
  if (d.r) { const [i, j] = ij(d.r); st.live.items[i].sets[j].r = Math.max(1, Math.round(+t.value) || 1); guardarLive(); return; }
  if (d.f) { draft.e[+d.i][d.f] = Math.max(d.f === 'd' ? 0 : 1, +t.value || 0); return; }
});
document.addEventListener('change', ev => {
  const t = ev.target, d = t.dataset;
  if (d.vibra !== undefined) { lsSet(VIB_KEY, t.checked); if (t.checked) vibrar('record'); return; }
  if (d.tstex !== undefined && tst) { tst.ex = t.value; render(); return; }
  if (pd && ['pdex', 'pdmus', 'pdrango', 'pdfin', 'pddias'].includes(t.id)) {
    const y = $('scr').scrollTop;
    if (t.id === 'pdex') pdEjercicio(t.value); else if (t.id === 'pdmus') pdMusculo(t.value); else if (t.id === 'pdrango') pd.rango = +t.value;
    else if (t.id === 'pddias') pd.dias = +t.value; else if (t.value) { pd.fin = t.value; pd.bloques = null; }
    pd.err = ''; render(); $('scr').scrollTop = y; return;
  }
  if (t.name === 'ejbase' && st.sheet === 'ejform' && ejd) { leerFormEj(); const y = $('scr').scrollTop; render(); $('scr').scrollTop = y; return; }
  if (t.id === 'esentrenador') {
    if (!t.checked && (misAlumnos().length || invitacionesEnviadas().length)) { t.checked = true; st.panel = { tipo: 'dejarentrenar' }; render(); return; }
    if (sinRed()) { t.checked = !t.checked; return; }
    sb.from('usuario').update({ es_entrenador: t.checked }).eq('id_usuario', YO).then(({ error }) => { if (error) { toast('No se pudo guardar.'); t.checked = !t.checked; return; } ME.es_entrenador = t.checked; if (t.checked) toast('Invita a tus alumnos desde Amigos → Alumnos'); });
    return;
  }
  if (t.id === 'permisoent') { const me = miEntrenador(); if (!me || sinRed()) { t.checked = !t.checked; return; } accionEntrena('permiso_entrenador', { p_permiso: t.checked }, t.checked ? 'Tu entrenador ya puede ver tu peso y tu edad' : 'Has retirado el permiso'); return; }
  if (t.id === 'feq') { bq.eq = t.value; render(); return; }
  if (t.id === 'ft') { bq.t = t.value; render(); return; }
  if (t.id === 'prog') { st.prog = t.value; render(); return; }
  if (d.rpe) { const [i, j] = ij(d.rpe); st.live.items[i].sets[j].rpe = t.value; guardarLive(); return; }
});
document.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (ev.target.id === 'fauth') { enviarAuth(ev.target); return; }
  if (ev.target.id === 'fclave') {
    if (sinRed()) return;
    const p = String(new FormData(ev.target).get('pass') || ''), msg = $('cmsg');
    if (!claveValida(p)) { msg.className = 'msg e'; msg.textContent = 'Mínimo 8 caracteres, con letras y números.'; return; }
    const { error } = await sb.auth.updateUser({ password: p });
    msg.className = error ? 'msg e' : 'msg ok'; msg.textContent = error ? traducir(error.message) : 'Contraseña cambiada.'; if (!error) ev.target.reset();
    return;
  }
  if (ev.target.id === 'fperfil') {
    if (sinRed()) return;
    const fd = new FormData(ev.target), g = k => String(fd.get(k) || '').trim(), msg = $('pmsg');
    if (!g('nombre')) { msg.className = 'msg e'; msg.textContent = 'Escribe tu nombre.'; return; }
    const peso = g('peso') ? +g('peso') : null;
    if (peso != null && !(peso > 0)) { msg.className = 'msg e'; msg.textContent = 'El peso no es válido.'; return; }
    const upd = { nombre: g('nombre'), genero: g('genero') || null, peso_corporal_kg: peso, fecha_nacimiento: g('nac') || null, mapa_muscular: st.mapaDraft || ME.mapa_muscular, mostrar_sugerencias: fd.get('sug') === 'on', progresion_automatica: fd.get('pauto') === 'on', calentamiento_automatico: fd.get('cauto') === 'on' };
    const { error } = await sb.from('usuario').update(upd).eq('id_usuario', YO);
    if (error) { msg.className = 'msg e'; msg.textContent = 'No se pudo guardar.'; return; }
    Object.assign(ME, upd); UID[YO].n = ME.nombre; UID[YO].g = ME.genero; UID[YO].mapa = ME.mapa_muscular; st.mapaDraft = null;
    st.sheet = null; toast('Perfil guardado'); render();
  }
});

/* arranque */
async function boot(user) {
  if (YO === user.id && ME) return;
  YO = user.id; st.who = YO;
  if ($('boot').hidden) mostrarSplash();
  try {
    if (!catalogoListo) await cargarCatalogo(); else await recargarPlantillas();
    await cargarUsuario(); ultimaCarga = Date.now();
    const l = lsGet(LIVE_KEY()); if (l && l.items) st.live = l;
    if (!ME.fecha_consentimiento) st.panel = { tipo: 'consentimiento' };
    else if (debeVerBienvenida() && !st.live) abrirBienvenida();
    render(); quitarSplash(); estadoRed();
    if (navigator.onLine) guardarLogros().then(nl => { if (nl.length) render(); }).catch(() => { });
    sincronizar();
  } catch (e) {
    console.error(e);
    $('boot').innerHTML = `<div class="marca" aria-hidden="true"><span class="sv">V</span><span class="sl">Y</span><span class="sl">N</span><span class="sl">T</span></div><span class="txt">No se pudo cargar VYNT. Revisa tu conexión.</span><button class="btn" type="button" onclick="location.reload()">Reintentar</button>`;
  }
}
// al volver a la app, recarga los datos de usuario y amigos (por si alguien ha cambiado algo)
let ultimaCarga = Date.now();
document.addEventListener('visibilitychange', async () => {
  pantallaEncendida();
  if (document.visibilityState !== 'visible' || !YO || !ME || st.busy || Date.now() - ultimaCarga < 30000) return;
  ultimaCarga = Date.now();
  sincronizar();
  try { await cargarUsuario(); if (!document.activeElement?.matches('input,select')) { const y = $('scr').scrollTop; render(); $('scr').scrollTop = y; } } catch (e) { console.error(e); }
});
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') { st.auth = 'reset'; YO = null; ME = null; setTimeout(showAuth); return; }
  if (session && session.user) { if (st.auth !== 'reset') setTimeout(() => boot(session.user)); }
  else if (!navigator.onLine && lsGet(AUTH_KEY)?.user) { const u = lsGet(AUTH_KEY).user; setTimeout(() => boot(u)); } // sin red no se puede renovar la sesión: se usa la guardada hasta que vuelva la conexión
  else { try { caches.delete('vynt-datos-v1'); } catch { } $('red')?.remove(); catalogoListo = false; ejd = null; VIN = []; COM = []; Object.keys(ALUS).forEach(k => delete ALUS[k]); st.alumnosListos = false; YO = null; ME = null; S = []; U = []; st.live = null; st.sheet = null; st.tab = 'inicio'; if (st.auth === 'sent') st.auth = 'in'; setTimeout(showAuth); }
});
setInterval(() => { if (st.live && !st.sheet && st.tab === 'entrenar' && !document.activeElement?.matches('input,select')) { const e = document.querySelector('.top .eyebrow'); if (e) e.textContent = `En curso · ${Math.floor((Date.now() - st.live.t0) / 60000)} min`; } }, 30000);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (st.logro || (st.panel && st.panel.tipo !== 'consentimiento'))) { st.logro = null; st.panel = null; render(); } });
