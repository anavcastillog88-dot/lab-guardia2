import { useState, useEffect, useMemo } from 'react'
import Head from 'next/head'
import { supabase } from '../lib/supabase'

// ── CONSTANTES ─────────────────────────────────────────────────
const EQUIPOS = [
  { id: 'cobas_c311', name: 'COBAS C311', area: 'Química' },
  { id: 'cobas_b221', name: 'COBAS B221', area: 'Gases y Electrolitos' },
  { id: 'xn550', name: 'XN-550', area: 'Hematología' },
  { id: 'xp300', name: 'XP-300', area: 'Hematología' },
  { id: 'cobas_t411', name: 'COBAS T411', area: 'Coagulación' },
  { id: 'kern', name: 'Sistema KERN', area: 'Sistemas' },
  { id: 'axonico', name: 'Sistema Axónico', area: 'Sistemas' },
  { id: 'bomba', name: 'Bomba de agua destilada', area: 'Otros' },
]
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

// ── HELPERS ─────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}
function fmtDateOnly(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
function fmtTimeOnly(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}
function nowDate() {
  return new Date().toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
}
function nowTime() {
  return new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
function getTS() { return new Date().toISOString() }
function isWeekend() { const d = new Date().getDay(); return d === 0 || d === 6 }
function tempStatus(t) {
  const n = parseFloat(t)
  if (isNaN(n)) return ''
  if (n >= 2 && n <= 8) return 'ok'
  if ((n >= 0 && n < 2) || (n > 8 && n <= 10)) return 'warn'
  return 'err'
}
function tempLabel(t) {
  const s = tempStatus(t)
  return s === 'ok' ? 'Normal' : s === 'warn' ? 'Limite' : 'Fuera de rango'
}

// ── PDF ─────────────────────────────────────────────────────────
function generateTempPDF(rows, mes, anio) {
  const { jsPDF } = window.jspdf
  const doc = new jsPDF()
  doc.setFillColor(30, 58, 138); doc.rect(0, 0, 210, 38, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text('LABORATORIO CENTRAL - POLICLINICO BANCARIO', 105, 13, { align: 'center' })
  doc.setFontSize(11); doc.setFont('helvetica', 'normal')
  doc.text('Reporte de Control de Temperatura de Heladera', 105, 21, { align: 'center' })
  doc.setFontSize(9)
  doc.text('Período: ' + MESES[mes] + ' ' + anio + '   |   Generado: ' + new Date().toLocaleDateString('es-AR'), 105, 29, { align: 'center' })
  doc.setDrawColor(30, 58, 138); doc.setLineWidth(0.8); doc.line(15, 42, 195, 42)
  doc.setTextColor(30, 30, 30); doc.setFontSize(9); doc.setFont('helvetica', 'normal')
  doc.text('Total de registros: ' + rows.length, 15, 49)
  const fuera = rows.filter(r => tempStatus(r.temp) === 'err').length
  const limite = rows.filter(r => tempStatus(r.temp) === 'warn').length
  doc.text('Normal: ' + (rows.length - fuera - limite) + '   Limite: ' + limite + '   Fuera de rango: ' + fuera, 15, 55)
  doc.autoTable({
    startY: 60,
    head: [['Fecha', 'Hora', 'Turno', 'Temperatura', 'Estado', 'Usuario']],
    body: rows.map(r => [fmtDateOnly(r.ts), fmtTimeOnly(r.ts), r.turno || '—', r.temp + '°C', tempLabel(r.temp), r.usuario || '—']),
    styles: { fillColor: [255, 255, 255], textColor: [30, 30, 30], fontSize: 9, lineColor: [200, 210, 230], lineWidth: 0.3 },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 245, 254] },
    theme: 'grid'
  })
  const py = doc.internal.pageSize.height - 12
  doc.setFontSize(8); doc.setTextColor(100, 100, 120); doc.setFont('helvetica', 'italic')
  doc.text('Bioq. Ana Virginia Castillo  |  Laboratorio Central  |  Policlínico Bancario', 105, py, { align: 'center' })
  doc.save('Temperaturas_' + MESES[mes] + '_' + anio + '.pdf')
}

function generateIncidenciasPDF(guardias, mes, anio) {
  const { jsPDF } = window.jspdf
  const doc = new jsPDF()
  const filtered = guardias.filter(g => {
    const d = new Date(g.ts)
    return d.getMonth() === mes && d.getFullYear() === anio && g.incidentes && g.incidentes.trim()
  })
  doc.setFillColor(153, 27, 27); doc.rect(0, 0, 210, 38, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(14); doc.setFont('helvetica', 'bold')
  doc.text('LABORATORIO CENTRAL - POLICLINICO BANCARIO', 105, 13, { align: 'center' })
  doc.setFontSize(11); doc.setFont('helvetica', 'normal')
  doc.text('Reporte Mensual de Incidencias', 105, 21, { align: 'center' })
  doc.setFontSize(9)
  doc.text('Período: ' + MESES[mes] + ' ' + anio + '   |   Generado: ' + new Date().toLocaleDateString('es-AR'), 105, 29, { align: 'center' })
  doc.setDrawColor(153, 27, 27); doc.setLineWidth(0.8); doc.line(15, 42, 195, 42)
  doc.setTextColor(30, 30, 30); doc.setFontSize(10); doc.setFont('helvetica', 'bold')
  doc.text('Total de incidencias del mes: ' + filtered.length, 15, 50)
  const counts = {}
  filtered.forEach(g => {
    EQUIPOS.forEach(eq => {
      const st = g.equipos?.[eq.id]?.status
      if (st === 'err' || st === 'warn') counts[eq.name] = (counts[eq.name] || 0) + 1
    })
  })
  let y = 57
  if (Object.keys(counts).length) {
    doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.text('Equipos involucrados:', 15, y); y += 5
    doc.setFont('helvetica', 'normal'); doc.setTextColor(60, 60, 80)
    Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([name, cnt]) => {
      doc.text('  • ' + name + ': ' + cnt, 15, y); y += 5
    })
    doc.setTextColor(30, 30, 30)
  }
  y += 3; doc.setDrawColor(200, 210, 230); doc.setLineWidth(0.4); doc.line(15, y, 195, y); y += 4
  doc.autoTable({
    startY: y,
    head: [['Fecha', 'Hora', 'Usuario', 'Descripción', 'Navify', 'N° Reclamo']],
    body: filtered.map(g => [
      fmtDateOnly(g.ts), fmtTimeOnly(g.ts), g.created_by || '—',
      (g.incidentes || '').slice(0, 70) + (g.incidentes?.length > 70 ? '...' : ''),
      g.navify ? 'Sí' : 'No', g.nav_num || '—'
    ]),
    styles: { fillColor: [255, 255, 255], textColor: [30, 30, 30], fontSize: 8, lineColor: [200, 210, 230], lineWidth: 0.3 },
    headStyles: { fillColor: [153, 27, 27], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 245, 245] },
    columnStyles: { 3: { cellWidth: 65 }, 4: { halign: 'center' }, 5: { halign: 'center' } },
    theme: 'grid'
  })
  const py = doc.internal.pageSize.height - 12
  doc.setFontSize(8); doc.setTextColor(100, 100, 120); doc.setFont('helvetica', 'italic')
  doc.text('Bioq. Ana Virginia Castillo  |  Laboratorio Central  |  Policlínico Bancario', 105, py, { align: 'center' })
  doc.save('Incidencias_' + MESES[mes] + '_' + anio + '.pdf')
}

// ── BUILD MSG ────────────────────────────────────────────────────
function buildMsg(data) {
  const { fecha, hora, entrega, recibe, obs_gen, equipos, cc,
    react_faltantes, consum_faltantes, react_vencer,
    pend_val, pend_toma, incidentes,
    navify, nav_num, nav_desc, kern_ticket, kern_num, kern_desc,
    temp_heladera, weekend_temps } = data

  let msg = '🏥 *PASE DE GUARDIA — LABORATORIO CENTRAL*\n🏦 *Policlínico Bancario*\n📅 ' + fecha + ' | 🕐 ' + hora + '\n\n'
  if (obs_gen?.trim()) msg += '📝 *OBSERVACIONES GENERALES:*\n' + obs_gen.trim() + '\n\n'
  if (temp_heladera) msg += '🌡 *TEMPERATURA HELADERA:* ' + temp_heladera + '°C  (' + tempLabel(temp_heladera) + ')\n\n'
  if (weekend_temps) {
    msg += '🌡 *TEMPERATURAS FIN DE SEMANA:*\n'
    if (weekend_temps.manana) msg += '  ☀ Mañana (08:00): ' + weekend_temps.manana + '°C  (' + tempLabel(weekend_temps.manana) + ')\n'
    if (weekend_temps.tarde) msg += '  🌇 Tarde (16:00): ' + weekend_temps.tarde + '°C  (' + tempLabel(weekend_temps.tarde) + ')\n'
    if (weekend_temps.noche) msg += '  🌙 Noche (20:00): ' + weekend_temps.noche + '°C  (' + tempLabel(weekend_temps.noche) + ')\n'
    msg += '\n'
  }
  const errEq = EQUIPOS.filter(e => (equipos?.[e.id]?.status || 'ok') === 'err')
  const warnEq = EQUIPOS.filter(e => (equipos?.[e.id]?.status || 'ok') === 'warn')
  const okConObs = EQUIPOS.filter(e => (equipos?.[e.id]?.status || 'ok') === 'ok' && (equipos?.[e.id]?.obs || '').trim())
  if (errEq.length) { msg += '🔴 *EQUIPOS FUERA DE SERVICIO:*\n'; errEq.forEach(e => { msg += '  • ' + e.name; const o = (equipos?.[e.id]?.obs || '').trim(); if (o) msg += ' → ' + o; msg += '\n' }); msg += '\n' }
  if (warnEq.length) { msg += '🟡 *EQUIPOS CON OBSERVACIONES:*\n'; warnEq.forEach(e => { msg += '  • ' + e.name; const o = (equipos?.[e.id]?.obs || '').trim(); if (o) msg += ' → ' + o; msg += '\n' }); msg += '\n' }
  if (okConObs.length) { msg += '🟢 *EQUIPOS OPERATIVOS CON NOTAS:*\n'; okConObs.forEach(e => { msg += '  • ' + e.name + ' → ' + (equipos?.[e.id]?.obs || '').trim() + '\n' }); msg += '\n' }
  if (!errEq.length && !warnEq.length && !okConObs.length) msg += '✅ *EQUIPOS:* Todos operativos\n\n'
  const errCC = EQUIPOS.filter(e => (cc?.[e.id]?.status || 'ok') === 'err')
  const warnCC = EQUIPOS.filter(e => (cc?.[e.id]?.status || 'ok') === 'warn')
  const okCCobs = EQUIPOS.filter(e => (cc?.[e.id]?.status || 'ok') === 'ok' && (cc?.[e.id]?.obs || '').trim())
  if (errCC.length) { msg += '🔴 *CONTROLES FUERA DE RANGO:*\n'; errCC.forEach(e => { msg += '  • ' + e.name; const o = (cc?.[e.id]?.obs || '').trim(); if (o) msg += ' → ' + o; msg += '\n' }); msg += '\n' }
  if (warnCC.length) { msg += '🟡 *CONTROLES A REVISAR:*\n'; warnCC.forEach(e => { msg += '  • ' + e.name; const o = (cc?.[e.id]?.obs || '').trim(); if (o) msg += ' → ' + o; msg += '\n' }); msg += '\n' }
  if (okCCobs.length) { msg += '🟢 *CONTROLES EN RANGO CON NOTAS:*\n'; okCCobs.forEach(e => { msg += '  • ' + e.name + ' → ' + (cc?.[e.id]?.obs || '').trim() + '\n' }); msg += '\n' }
  if (!errCC.length && !warnCC.length && !okCCobs.length) msg += '✅ *CONTROLES DE CALIDAD:* Todos en rango\n\n'
  if (react_faltantes?.trim()) msg += '🧪 *REACTIVOS FALTANTES:*\n' + react_faltantes.trim() + '\n\n'
  if (consum_faltantes?.trim()) msg += '📦 *CONSUMIBLES FALTANTES:*\n' + consum_faltantes.trim() + '\n\n'
  if (react_vencer?.trim()) msg += '⚠ *REACTIVOS POR VENCER:*\n' + react_vencer.trim() + '\n\n'
  if (pend_val?.trim()) msg += '📋 *PENDIENTES POR VALIDAR:*\n' + pend_val.trim() + '\n\n'
  if (pend_toma?.trim()) msg += '💉 *PENDIENTES POR TOMAR:*\n' + pend_toma.trim() + '\n\n'
  if (incidentes?.trim()) msg += '⚠ *INCIDENTES / NOVEDADES:*\n' + incidentes.trim() + '\n\n'
  if (navify && nav_num) msg += '📞 *RECLAMO NAVIFY N°:* ' + nav_num + (nav_desc ? '\n  ' + nav_desc : '') + '\n\n'
  if (kern_ticket && kern_num) msg += '🎫 *TICKET KERN N°:* ' + kern_num + (kern_desc ? '\n  ' + kern_desc : '') + '\n\n'
  msg += '─────────────────────────\n👩‍🔬 *Entrega:* ' + entrega + '\n👩‍🔬 *Recibe:* ' + (recibe || '—')
  return msg
}

// ── COMPONENTES UI ───────────────────────────────────────────────
function EquipCard({ equip, val, onChange }) {
  const st = val?.status || 'ok'
  return (
    <div className={`equip-card ${st === 'ok' ? 'status-ok' : st === 'warn' ? 'status-warn' : 'status-err'}`}>
      <div className="equip-name">{equip.name}</div>
      <div className="equip-sub">{equip.area}</div>
      <div className="status-select">
        {['ok', 'warn', 'err'].map(s => (
          <button key={s} className={`status-btn${st === s ? ' active-' + s : ''}`} onClick={() => onChange({ ...val, status: s })}>
            {s === 'ok' ? '🟢 OK' : s === 'warn' ? '🟡 Obs' : '🔴 Error'}
          </button>
        ))}
      </div>
      <textarea className="equip-obs" placeholder="Observación (aparecerá en el informe)"
        value={val?.obs || ''} onChange={e => onChange({ ...val, obs: e.target.value })} rows={2} />
    </div>
  )
}

function TempModule({ weekend, tempHeladera, setTempHeladera, weekendTemps, setWeekendTemps }) {
  const ts = tempStatus(tempHeladera)
  if (!weekend) return (
    <div className="temp-card">
      <div className="temp-card-title">🌡 Temperatura de heladera <span style={{ fontSize: '10px', color: 'var(--text3)' }}>Rango normal: 2°C – 8°C</span></div>
      <div className="temp-input-wrap">
        <input className="temp-input" type="number" step="0.1" placeholder="4.0"
          value={tempHeladera} onChange={e => setTempHeladera(e.target.value)} />
        <span className="temp-unit">°C</span>
        {tempHeladera && <span className={`temp-badge ${ts || 'ok'}`}>{tempLabel(tempHeladera)}</span>}
      </div>
    </div>
  )
  return (
    <div style={{ background: 'linear-gradient(135deg,#0f1e47,#1a0f3a)', border: '1px solid #2d3a6e', borderRadius: '11px', padding: '13px', marginBottom: '12px' }}>
      <div style={{ fontSize: '12px', fontWeight: '700', color: '#a5b4fc', marginBottom: '12px' }}>🌡 Control de Temperaturas — Fin de Semana</div>
      <div className="weekend-grid">
        {[['manana', '☀ Mañana', '08:00'], ['tarde', '🌇 Tarde', '16:00'], ['noche', '🌙 Noche', '20:00']].map(([key, label, hora]) => {
          const val = weekendTemps[key] || ''; const ts2 = tempStatus(val)
          return (
            <div key={key} style={{ background: 'rgba(0,0,0,.3)', borderRadius: '8px', padding: '11px' }}>
              <div style={{ fontSize: '11px', fontWeight: '600', color: '#c7d2fe', marginBottom: '6px' }}>{label} · <span style={{ color: 'var(--text3)' }}>{hora}</span></div>
              <div className="temp-input-wrap">
                <input className="temp-input" type="number" step="0.1" placeholder="4.0" value={val}
                  onChange={e => setWeekendTemps(p => ({ ...p, [key]: e.target.value }))} />
                <span className="temp-unit">°C</span>
              </div>
              {val && <div style={{ marginTop: '5px' }}><span className={`temp-badge ${ts2 || 'ok'}`}>{tempLabel(val)}</span></div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function EquipDashboard({ guardias }) {
  const lastStates = useMemo(() => {
    const states = {}
    guardias.forEach(g => {
      EQUIPOS.forEach(eq => {
        const v = g.equipos?.[eq.id]
        if (v) states[eq.id] = { status: v.status, obs: v.obs, ts: g.ts, user: g.created_by }
      })
    })
    return states
  }, [guardias])
  const counts = { ok: 0, warn: 0, err: 0 }
  EQUIPOS.forEach(e => { const s = lastStates[e.id]?.status || 'ok'; counts[s]++ })
  return (
    <div>
      <div className="equip-summary-row">
        <div className="equip-sum-card ok"><div className="equip-sum-num">{counts.ok}</div><div className="equip-sum-lbl">🟢 Operativos</div></div>
        <div className="equip-sum-card warn"><div className="equip-sum-num">{counts.warn}</div><div className="equip-sum-lbl">🟡 Con observaciones</div></div>
        <div className="equip-sum-card err"><div className="equip-sum-num">{counts.err}</div><div className="equip-sum-lbl">🔴 En error</div></div>
      </div>
      <div className="equip-dash-grid">
        {EQUIPOS.map(eq => {
          const st = lastStates[eq.id]; const status = st?.status || 'ok'
          return (
            <div key={eq.id} className={`equip-dash-card ${status}`}>
              <div className="equip-dash-name">{eq.name}</div>
              <div style={{ fontSize: '10px', color: 'var(--text3)', marginBottom: '5px' }}>{eq.area}</div>
              <div className={`equip-dash-status ${status}`}>{status === 'ok' ? '🟢 OPERATIVO' : status === 'warn' ? '🟡 OBSERVACIÓN' : '🔴 ERROR'}</div>
              {st ? (
                <div className="equip-dash-meta">
                  <div>👤 {st.user}</div>
                  <div>🕐 {fmtDate(st.ts)}</div>
                  {st.obs && <div style={{ color: 'var(--text2)', marginTop: '3px', fontStyle: 'italic' }}>"{st.obs}"</div>}
                </div>
              ) : <div className="equip-dash-meta">Sin registros aún</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function GuardiaForm({ currentUser, onSave, onCancel }) {
  const today = new Date()
  const weekend = isWeekend()
  const [fecha, setFecha] = useState(today.toISOString().slice(0, 10))
  const [hora, setHora] = useState(today.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }))
  const [entrega, setEntrega] = useState(currentUser.name)
  const [recibe, setRecibe] = useState('')
  const [obsGen, setObsGen] = useState('')
  const [equipos, setEquipos] = useState({})
  const [cc, setCc] = useState({})
  const [stockStatus, setStockStatus] = useState('ok')
  const [reactFaltantes, setReactFaltantes] = useState('')
  const [consumFaltantes, setConsFaltantes] = useState('')
  const [reactVencer, setReactVencer] = useState('')
  const [pendVal, setPendVal] = useState('')
  const [pendToma, setPendToma] = useState('')
  const [incidentes, setIncidentes] = useState('')
  const [navify, setNavify] = useState(false)
  const [navNum, setNavNum] = useState('')
  const [navDesc, setNavDesc] = useState('')
  const [kernTicket, setKernTicket] = useState(false)
  const [kernNum, setKernNum] = useState('')
  const [kernDesc, setKernDesc] = useState('')
  const [tempHeladera, setTempHeladera] = useState('')
  const [weekendTemps, setWeekendTemps] = useState({ manana: '', tarde: '', noche: '' })
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)

  const setEq = (id, v) => setEquipos(p => ({ ...p, [id]: v }))
  const setCcEq = (id, v) => setCc(p => ({ ...p, [id]: v }))

  const getData = () => ({
    fecha, hora, entrega, recibe,
    obs_gen: obsGen, equipos, cc,
    stock: { status: stockStatus },
    react_faltantes: reactFaltantes,
    consum_faltantes: consumFaltantes,
    react_vencer: reactVencer,
    pend_val: pendVal, pend_toma: pendToma, incidentes,
    navify, nav_num: navNum, nav_desc: navDesc,
    kern_ticket: kernTicket, kern_num: kernNum, kern_desc: kernDesc,
    temp_heladera: weekend ? '' : tempHeladera,
    weekend_temps: weekend ? weekendTemps : null,
    turno: weekend ? 'Fin de Semana' : 'Semana',
  })

  const handleSave = async () => {
    setSaving(true)
    const d = getData()
    const record = {
      id: 'g' + Date.now(),
      ts: getTS(),
      created_by: currentUser.username,
      msg: buildMsg(d),
      ...d,
    }
    const { error } = await supabase.from('guardias').insert([record])
    setSaving(false)
    if (error) { alert('Error al guardar: ' + error.message); return }
    onSave(record)
  }

  const steps = [
    { l: 'General', i: '📋' }, { l: 'Temp.', i: '🌡' }, { l: 'Equipos', i: '⚙' },
    { l: 'CC', i: '🔬' }, { l: 'Stock', i: '📦' }, { l: 'Novedades', i: '📝' }, { l: 'Resumen', i: '✅' }
  ]

  return (
    <div>
      <div className="card-header">
        <div className="card-title">📝 Nuevo Pase de Guardia</div>
        <button className="btn btn-ghost btn-sm" onClick={onCancel}>Cancelar</button>
      </div>
      <div style={{ display: 'flex', gap: '5px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {steps.map((s, i) => (
          <button key={i} className={`nav-tab${step === i ? ' active' : ''}`}
            onClick={() => setStep(i)} style={{ fontSize: '11px', padding: '5px 10px' }}>
            {s.i} {s.l}
          </button>
        ))}
      </div>

      {step === 0 && (
        <div>
          <div className="form-row">
            <div className="form-group"><label>Fecha</label><input type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></div>
            <div className="form-group"><label>Hora</label><input type="time" value={hora} onChange={e => setHora(e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Bioquímico que entrega</label><input value={entrega} onChange={e => setEntrega(e.target.value)} /></div>
            <div className="form-group"><label>Bioquímico que recibe</label><input value={recibe} onChange={e => setRecibe(e.target.value)} placeholder="Nombre completo" /></div>
          </div>
          <div className="form-group"><label>Observaciones generales</label><textarea value={obsGen} onChange={e => setObsGen(e.target.value)} rows={3} /></div>
          <div style={{ textAlign: 'right' }}><button className="btn btn-primary" onClick={() => setStep(1)}>Siguiente →</button></div>
        </div>
      )}

      {step === 1 && (
        <div>
          <TempModule weekend={weekend} tempHeladera={tempHeladera} setTempHeladera={setTempHeladera} weekendTemps={weekendTemps} setWeekendTemps={setWeekendTemps} />
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <button className="btn btn-ghost" onClick={() => setStep(0)}>← Anterior</button>
            <button className="btn btn-primary" onClick={() => setStep(2)}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <div className="info-tip">💡 Las observaciones de cada equipo aparecerán en el informe final.</div>
          <div className="section-label">Estado operativo de equipos</div>
          {['Química', 'Gases y Electrolitos', 'Hematología', 'Coagulación', 'Sistemas', 'Otros'].map(area => {
            const eq = EQUIPOS.filter(e => e.area === area)
            if (!eq.length) return null
            return (
              <div key={area} style={{ marginBottom: '14px' }}>
                <div style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text3)', marginBottom: '7px', textTransform: 'uppercase', letterSpacing: '.5px' }}>{area}</div>
                <div className="equip-grid">{eq.map(e => <EquipCard key={e.id} equip={e} val={equipos[e.id] || { status: 'ok', obs: '' }} onChange={v => setEq(e.id, v)} />)}</div>
              </div>
            )
          })}
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button className="btn btn-ghost" onClick={() => setStep(1)}>← Anterior</button>
            <button className="btn btn-primary" onClick={() => setStep(3)}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div>
          <div className="info-tip">💡 Las observaciones de controles aparecerán en el informe.</div>
          <div className="section-label">Controles de calidad</div>
          <div className="equip-grid">{EQUIPOS.map(e => <EquipCard key={e.id} equip={e} val={cc[e.id] || { status: 'ok', obs: '' }} onChange={v => setCcEq(e.id, v)} />)}</div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button className="btn btn-ghost" onClick={() => setStep(2)}>← Anterior</button>
            <button className="btn btn-primary" onClick={() => setStep(4)}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div>
          <div className="section-label">Reactivos y consumibles</div>
          <div style={{ display: 'flex', gap: '7px', marginBottom: '12px' }}>
            {['ok', 'warn', 'err'].map(s => (
              <button key={s} className={`status-btn${stockStatus === s ? ' active-' + s : ''}`} onClick={() => setStockStatus(s)}>
                {s === 'ok' ? '🟢 Stock OK' : s === 'warn' ? '🟡 Stock bajo' : '🔴 Sin stock'}
              </button>
            ))}
          </div>
          <div className="form-group"><label>Reactivos faltantes</label><textarea value={reactFaltantes} onChange={e => setReactFaltantes(e.target.value)} rows={2} /></div>
          <div className="form-group"><label>Consumibles faltantes</label><textarea value={consumFaltantes} onChange={e => setConsFaltantes(e.target.value)} rows={2} /></div>
          <div className="form-group"><label>Reactivos por vencer</label><textarea value={reactVencer} onChange={e => setReactVencer(e.target.value)} rows={2} /></div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button className="btn btn-ghost" onClick={() => setStep(3)}>← Anterior</button>
            <button className="btn btn-primary" onClick={() => setStep(5)}>Siguiente →</button>
          </div>
        </div>
      )}

      {step === 5 && (
        <div>
          <div className="section-label">Novedades y pendientes</div>
          <div className="form-group"><label>📋 Muestras pendientes por validar</label><textarea value={pendVal} onChange={e => setPendVal(e.target.value)} rows={2} /></div>
          <div className="form-group"><label>💉 Muestras pendientes por tomar</label><textarea value={pendToma} onChange={e => setPendToma(e.target.value)} rows={2} /></div>
          <div className="form-group"><label>⚠ Incidentes y novedades</label><textarea value={incidentes} onChange={e => setIncidentes(e.target.value)} rows={3} /></div>
          <div className="section-label" style={{ marginTop: '16px' }}>Portales de soporte</div>
          <div className="portales-grid">
            <div className="portal-banner navify">
              <div className="portal-info"><h3>🔵 Navify Portal</h3><p>Soporte Roche</p></div>
              <a href="https://navifyportal.roche.com/ar/es-ar/about" target="_blank" rel="noreferrer" className="btn-portal navify">Abrir ↗</a>
            </div>
            <div className="portal-banner kern">
              <div className="portal-info"><h3>🟣 KERN Zendesk</h3><p>Soporte KERN</p></div>
              <a href="https://kernit.zendesk.com/auth/v3/signin" target="_blank" rel="noreferrer" className="btn-portal kern">Abrir ↗</a>
            </div>
          </div>
          <div className="incidencia-section">
            <div className="incidencia-header navify">🔵 Incidencia Navify</div>
            <label className="check-row" style={{ marginBottom: '9px' }}>
              <input type="checkbox" checked={navify} onChange={e => setNavify(e.target.checked)} />
              <span className="check-label">Incidencia reportada a Navify</span>
            </label>
            {navify && <div className="form-row">
              <div className="form-group"><label>N° reclamo</label><input value={navNum} onChange={e => setNavNum(e.target.value)} placeholder="Ej: 458721" /></div>
              <div className="form-group"><label>Descripción</label><input value={navDesc} onChange={e => setNavDesc(e.target.value)} /></div>
            </div>}
          </div>
          <div className="incidencia-section">
            <div className="incidencia-header kern">🟣 Ticket KERN Zendesk</div>
            <label className="check-row" style={{ marginBottom: '9px' }}>
              <input type="checkbox" checked={kernTicket} onChange={e => setKernTicket(e.target.checked)} />
              <span className="check-label">Ticket reportado en KERN Zendesk</span>
            </label>
            {kernTicket && <div className="form-row">
              <div className="form-group"><label>N° ticket</label><input value={kernNum} onChange={e => setKernNum(e.target.value)} placeholder="Ej: 10234" /></div>
              <div className="form-group"><label>Descripción</label><input value={kernDesc} onChange={e => setKernDesc(e.target.value)} /></div>
            </div>}
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button className="btn btn-ghost" onClick={() => setStep(4)}>← Anterior</button>
            <button className="btn btn-primary" onClick={() => setStep(6)}>Ver resumen →</button>
          </div>
        </div>
      )}

      {step === 6 && (
        <div>
          <div className="section-label">Resumen completo</div>
          <div className="summary-box">{buildMsg(getData())}</div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
            <button className="btn btn-ghost" onClick={() => setStep(5)}>← Editar</button>
            <button className="btn btn-green" onClick={() => window.open('https://web.whatsapp.com/send?text=' + encodeURIComponent(buildMsg(getData())), '_blank')}>📱 WhatsApp</button>
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : '💾 Guardar'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── APP PRINCIPAL ────────────────────────────────────────────────
export default function Home() {
  const [users, setUsers] = useState([])
  const [guardias, setGuardias] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [loginUser, setLoginUser] = useState('')
  const [loginPass, setLoginPass] = useState('')
  const [loginErr, setLoginErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('home')
  const [newPass, setNewPass] = useState('')
  const [newPass2, setNewPass2] = useState('')
  const [passErr, setPassErr] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [viewGuardia, setViewGuardia] = useState(null)
  const [clockTime, setClockTime] = useState('')
  const [mesTemp, setMesTemp] = useState(new Date().getMonth())
  const [anioTemp, setAnioTemp] = useState(new Date().getFullYear())
  const [mesInc, setMesInc] = useState(new Date().getMonth())
  const [anioInc, setAnioInc] = useState(new Date().getFullYear())
  const [newUserForm, setNewUserForm] = useState({ username: '', name: '', password: '1234Lab', role: 'user' })
  const [adminMsg, setAdminMsg] = useState('')
  const [toast, setToast] = useState('')

  const showToast = (m) => { setToast(m); setTimeout(() => setToast(''), 2500) }

  useEffect(() => {
    setClockTime(nowTime())
    const id = setInterval(() => setClockTime(nowTime()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    const [{ data: u }, { data: g }] = await Promise.all([
      supabase.from('usuarios').select('*').order('created_at'),
      supabase.from('guardias').select('*').order('ts')
    ])
    if (u) setUsers(u)
    if (g) setGuardias(g)
    setLoading(false)
  }

  const login = async () => {
    const u = users.find(x => x.username === loginUser && x.password === loginPass)
    if (!u) { setLoginErr('Usuario o contraseña incorrectos.'); return }
    setLoginErr('')
    setCurrentUser(u)
  }

  const changeFirstPass = async () => {
    if (newPass.length < 6) { setPassErr('Mínimo 6 caracteres.'); return }
    if (newPass !== newPass2) { setPassErr('Las contraseñas no coinciden.'); return }
    const { error } = await supabase.from('usuarios').update({ password: newPass, first_login: false }).eq('id', currentUser.id)
    if (error) { setPassErr('Error al guardar: ' + error.message); return }
    const updated = { ...currentUser, password: newPass, first_login: false }
    setUsers(p => p.map(u => u.id === updated.id ? updated : u))
    setCurrentUser(updated)
    setPassErr('')
  }

  const logout = () => { setCurrentUser(null); setLoginUser(''); setLoginPass(''); setTab('home'); setShowForm(false) }

  const saveGuardia = (data) => { setGuardias(p => [...p, data]); setShowForm(false); setTab('history') }

  const deleteGuardia = async (id) => {
    if (!confirm('¿Eliminar este registro?')) return
    await supabase.from('guardias').delete().eq('id', id)
    setGuardias(p => p.filter(g => g.id !== id))
  }

  const createUser = async () => {
    if (!newUserForm.username.trim() || !newUserForm.name.trim()) { setAdminMsg('Completá usuario y nombre.'); return }
    if (users.find(u => u.username === newUserForm.username)) { setAdminMsg('El usuario ya existe.'); return }
    const newU = { id: 'u' + Date.now(), ...newUserForm, first_login: true }
    const { error } = await supabase.from('usuarios').insert([newU])
    if (error) { setAdminMsg('Error: ' + error.message); return }
    setUsers(p => [...p, newU])
    setNewUserForm({ username: '', name: '', password: '1234Lab', role: 'user' })
    setAdminMsg('✅ Usuario creado correctamente.')
    setTimeout(() => setAdminMsg(''), 3000)
  }

  const resetPass = async (uid) => {
    await supabase.from('usuarios').update({ password: '1234Lab', first_login: true }).eq('id', uid)
    setUsers(p => p.map(u => u.id === uid ? { ...u, password: '1234Lab', first_login: true } : u))
    setAdminMsg('✅ Contraseña reseteada a: 1234Lab')
    setTimeout(() => setAdminMsg(''), 3000)
  }

  const deleteUser = async (uid) => {
    await supabase.from('usuarios').delete().eq('id', uid)
    setUsers(p => p.filter(u => u.id !== uid))
  }

  const isAdmin = currentUser?.role === 'admin'
  const errEquips = guardias.length > 0 ? Object.values(guardias[guardias.length - 1]?.equipos || {}).filter(v => v.status === 'err').length : 0

  // Historial de temperaturas
  const tempRows = []
  guardias.forEach(g => {
    if (g.temp_heladera) tempRows.push({ ts: g.ts, turno: g.turno || 'Semana', temp: g.temp_heladera, usuario: g.created_by })
    if (g.weekend_temps) {
      const { manana, tarde, noche } = g.weekend_temps
      if (manana) tempRows.push({ ts: g.ts, turno: 'FS - Mañana', temp: manana, usuario: g.created_by })
      if (tarde) tempRows.push({ ts: g.ts, turno: 'FS - Tarde', temp: tarde, usuario: g.created_by })
      if (noche) tempRows.push({ ts: g.ts, turno: 'FS - Noche', temp: noche, usuario: g.created_by })
    }
  })
  tempRows.sort((a, b) => new Date(b.ts) - new Date(a.ts))

  const filteredInc = guardias.filter(g => {
    const d = new Date(g.ts)
    return d.getMonth() === mesInc && d.getFullYear() === anioInc && g.incidentes?.trim()
  })

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px' }}>
      <div style={{ fontSize: '32px' }}>🏥</div>
      <div style={{ fontSize: '14px', color: 'var(--text2)' }}>Cargando LabGuardia...</div>
    </div>
  )

  if (!currentUser) return (
    <>
      <Head><title>LabGuardia — Policlínico Bancario</title></Head>
      <div className="login-wrap">
        <div className="login-card">
          <div className="login-logo">
            <div style={{ fontSize: '34px', marginBottom: '7px' }}>🏥</div>
            <h1>LabGuardia</h1>
            <div className="login-inst"><strong style={{ color: 'var(--text)', fontSize: '13px' }}>Laboratorio Central</strong><br />Policlínico Bancario</div>
          </div>
          {loginErr && <div className="error-msg">{loginErr}</div>}
          <div className="form-group"><label>Usuario</label><input value={loginUser} onChange={e => setLoginUser(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} placeholder="Ingresá tu usuario" autoComplete="username" /></div>
          <div className="form-group"><label>Contraseña</label><input type="password" value={loginPass} onChange={e => setLoginPass(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} placeholder="••••••••" autoComplete="current-password" /></div>
          <button className="btn btn-primary" style={{ width: '100%', padding: '10px' }} onClick={login}>Ingresar</button>
          <div className="login-credit">Sistema desarrollado por<br /><strong>Bioq. Ana Virginia Castillo</strong><br />Laboratorio Central · Policlínico Bancario</div>
        </div>
      </div>
    </>
  )

  if (currentUser.first_login) return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-logo">
          <div style={{ fontSize: '26px', marginBottom: '7px' }}>🔐</div>
          <h1>Cambio de contraseña</h1>
          <p style={{ fontSize: '11px', color: 'var(--text2)', marginTop: '3px' }}>Establecé una nueva contraseña para continuar</p>
        </div>
        {passErr && <div className="error-msg">{passErr}</div>}
        <div style={{ background: 'var(--blue-bg)', border: '1px solid var(--blue-b)', borderRadius: '7px', padding: '9px 11px', marginBottom: '12px', fontSize: '11px', color: 'var(--blue)' }}>
          👋 Hola, {currentUser.name}. Mínimo 6 caracteres.
        </div>
        <div className="form-group"><label>Nueva contraseña</label><input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="Mínimo 6 caracteres" /></div>
        <div className="form-group"><label>Confirmar</label><input type="password" value={newPass2} onChange={e => setNewPass2(e.target.value)} onKeyDown={e => e.key === 'Enter' && changeFirstPass()} /></div>
        <button className="btn btn-primary" style={{ width: '100%', padding: '10px' }} onClick={changeFirstPass}>Establecer contraseña</button>
        <button className="btn btn-ghost" style={{ width: '100%', marginTop: '7px' }} onClick={logout}>Volver</button>
      </div>
    </div>
  )

  return (
    <>
      <Head><title>LabGuardia — Policlínico Bancario</title></Head>
      <div className="app">
        <div className="topbar">
          <div className="topbar-left">
            <div className="logo"><span className="logo-dot"></span>🏥 LabGuardia</div>
            <span style={{ fontSize: '10px', color: 'var(--text3)' }}>Policlínico Bancario</span>
            <span className={`badge ${isAdmin ? 'badge-blue' : 'badge-green'}`}>{isAdmin ? 'ADMIN' : 'USUARIO'}</span>
          </div>
          <div className="topbar-right">
            <div className="user-badge">
              <div className="user-avatar">{currentUser.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}</div>
              <span>{currentUser.name}</span>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={logout}>Salir</button>
          </div>
        </div>

        <div className="main">
          <div className="datetime-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><span className="dt-label">📅</span><span className="dt-value mono">{nowDate()}</span></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><span className="dt-label">🕐</span><span className="dt-value mono">{clockTime}</span></div>
            {isWeekend() && <span className="badge badge-yellow" style={{ fontSize: '10px' }}>🗓 Fin de semana</span>}
            <div style={{ marginLeft: 'auto' }}>
              {!showForm && <button className="btn btn-primary" onClick={() => { setShowForm(true); setTab('form') }}>+ Nuevo Pase</button>}
            </div>
          </div>

          {!showForm && (
            <div className="nav-tabs">
              <button className={`nav-tab${tab === 'home' ? ' active' : ''}`} onClick={() => setTab('home')}>🏠 Inicio</button>
              <button className={`nav-tab${tab === 'equipos' ? ' active' : ''}`} onClick={() => setTab('equipos')}>⚙ Equipos</button>
              <button className={`nav-tab${tab === 'temps' ? ' active' : ''}`} onClick={() => setTab('temps')}>🌡 Temperaturas</button>
              <button className={`nav-tab${tab === 'history' ? ' active' : ''}`} onClick={() => setTab('history')}>📋 Historial</button>
              {isAdmin && <button className={`nav-tab${tab === 'admin' ? ' active' : ''}`} onClick={() => setTab('admin')}>⚙ Admin</button>}
            </div>
          )}

          {showForm && <div className="card"><GuardiaForm currentUser={currentUser} onSave={saveGuardia} onCancel={() => { setShowForm(false); setTab('home') }} /></div>}

          {!showForm && tab === 'home' && (
            <div>
              <div className="credit-banner">
                <div className="credit-icon">👩‍🔬</div>
                <div className="credit-text">
                  <h3>Laboratorio Central · Policlínico Bancario</h3>
                  <p>Sistema desarrollado por <span>Bioq. Ana Virginia Castillo</span></p>
                </div>
              </div>
              <div className="stats-row">
                <div className="stat-card"><div className="stat-num">{guardias.length}</div><div className="stat-lbl">Guardias</div></div>
                <div className="stat-card"><div className="stat-num" style={{ color: errEquips > 0 ? 'var(--red)' : 'var(--green)' }}>{errEquips}</div><div className="stat-lbl">Equipos en error</div></div>
                <div className="stat-card"><div className="stat-num">{users.length}</div><div className="stat-lbl">Usuarios</div></div>
                <div className="stat-card"><div className="stat-num" style={{ fontSize: '14px', color: 'var(--accent)' }}>{currentUser.name.split(' ')[0]}</div><div className="stat-lbl">Sesión</div></div>
              </div>
              <div className="card">
                <div className="card-header">
                  <div className="card-title">📋 Guardias recientes</div>
                  <button className="btn btn-ghost btn-sm" onClick={() => setTab('history')}>Ver todas</button>
                </div>
                {guardias.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text3)' }}>No hay guardias aún.</div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="hist-table">
                      <thead><tr>{['Fecha', 'Entrega → Recibe', 'Equipos', 'Temp.', 'Soporte'].map(c => <th key={c}>{c}</th>)}</tr></thead>
                      <tbody>
                        {guardias.slice(-4).reverse().map(g => {
                          const errEq = Object.values(g.equipos || {}).filter(v => v.status === 'err').length
                          const warnEq = Object.values(g.equipos || {}).filter(v => v.status === 'warn').length
                          const ts2 = g.temp_heladera ? tempStatus(g.temp_heladera) : ''
                          return (
                            <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => setViewGuardia(g)}>
                              <td><span className="mono">{fmtDate(g.ts)}</span></td>
                              <td>{g.entrega} → {g.recibe || '—'}</td>
                              <td>
                                {errEq > 0 && <span className="badge badge-red" style={{ marginRight: '3px' }}>{errEq} error</span>}
                                {warnEq > 0 && <span className="badge badge-yellow">{warnEq} obs</span>}
                                {errEq === 0 && warnEq === 0 && <span className="badge badge-green">OK</span>}
                              </td>
                              <td>{g.temp_heladera ? <span className="mono" style={{ fontWeight: '700', fontSize: '12px', color: ts2 === 'ok' ? 'var(--green)' : ts2 === 'warn' ? 'var(--yellow)' : 'var(--red)' }}>{g.temp_heladera}°C</span> : <span style={{ color: 'var(--text3)', fontSize: '10px' }}>—</span>}</td>
                              <td>
                                {g.navify && <span className="badge badge-blue" style={{ fontSize: '9px', marginRight: '3px' }}>NAV</span>}
                                {g.kern_ticket && <span className="badge" style={{ background: '#1a0f2e', color: '#c4b5fd', border: '1px solid #4c1d95', fontSize: '9px' }}>KERN</span>}
                                {!g.navify && !g.kern_ticket && <span style={{ color: 'var(--text3)', fontSize: '10px' }}>—</span>}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {!showForm && tab === 'equipos' && (
            <div className="card">
              <div className="card-header">
                <div className="card-title">⚙ Estado actual de equipos</div>
                <span style={{ fontSize: '10px', color: 'var(--text3)' }}>Basado en el último registro</span>
              </div>
              <EquipDashboard guardias={guardias} />
            </div>
          )}

          {!showForm && tab === 'temps' && (
            <div className="card">
              <div className="card-header"><div className="card-title">🌡 Historial de temperaturas</div></div>
              {tempRows.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px', color: 'var(--text3)' }}>🌡 No hay temperaturas registradas aún.</div>
              ) : (
                <>
                  {isAdmin && (
                    <div className="report-panel">
                      <h3>📄 Reporte mensual PDF — Temperaturas</h3>
                      <div className="month-selector">
                        <select style={{ width: 'auto' }} value={mesTemp} onChange={e => setMesTemp(+e.target.value)}>{MESES.map((m, i) => <option key={i} value={i}>{m}</option>)}</select>
                        <select style={{ width: 'auto' }} value={anioTemp} onChange={e => setAnioTemp(+e.target.value)}>{[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}</select>
                        <button className="btn-pdf" onClick={() => generateTempPDF(tempRows.filter(r => { const d = new Date(r.ts); return d.getMonth() === mesTemp && d.getFullYear() === anioTemp }), mesTemp, anioTemp)}>📥 Descargar PDF</button>
                      </div>
                    </div>
                  )}
                  <div style={{ overflowX: 'auto' }}>
                    <table className="hist-table">
                      <thead><tr>{['Fecha', 'Hora', 'Turno', 'Temperatura', 'Estado', 'Usuario'].map(c => <th key={c}>{c}</th>)}</tr></thead>
                      <tbody>
                        {tempRows.slice(0, 60).map((r, i) => {
                          const ts2 = tempStatus(r.temp)
                          return (
                            <tr key={i}>
                              <td>{fmtDateOnly(r.ts)}</td>
                              <td><span className="mono">{fmtTimeOnly(r.ts)}</span></td>
                              <td>{r.turno}</td>
                              <td><span className="mono" style={{ fontWeight: '700', color: ts2 === 'ok' ? 'var(--green)' : ts2 === 'warn' ? 'var(--yellow)' : 'var(--red)' }}>{r.temp}°C</span></td>
                              <td><span className={`badge ${ts2 === 'ok' ? 'badge-green' : ts2 === 'warn' ? 'badge-yellow' : 'badge-red'}`}>{ts2 === 'ok' ? 'Normal' : ts2 === 'warn' ? 'Límite' : 'Fuera rango'}</span></td>
                              <td>{r.usuario}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {!showForm && tab === 'history' && (
            <div className="card">
              <div className="card-header"><div className="card-title">📋 Historial completo de guardias</div></div>
              {guardias.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px', color: 'var(--text3)' }}>📂 No hay registros aún.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="hist-table">
                    <thead><tr>{['Fecha/Hora', 'Entrega', 'Recibe', 'Equipos', 'CC', 'Temp.', 'Soporte', ''].map(c => <th key={c}>{c}</th>)}</tr></thead>
                    <tbody>
                      {guardias.slice().reverse().map(g => {
                        const errEq = Object.values(g.equipos || {}).filter(v => v.status === 'err').length
                        const warnEq = Object.values(g.equipos || {}).filter(v => v.status === 'warn').length
                        const errCC = Object.values(g.cc || {}).filter(v => v.status === 'err').length
                        const ts2 = g.temp_heladera ? tempStatus(g.temp_heladera) : ''
                        return (
                          <tr key={g.id}>
                            <td><span className="mono">{fmtDate(g.ts)}</span></td>
                            <td>{g.entrega || '—'}</td>
                            <td>{g.recibe || '—'}</td>
                            <td>
                              {errEq > 0 && <span className="badge badge-red" style={{ marginRight: '3px' }}>{errEq} ✗</span>}
                              {warnEq > 0 && <span className="badge badge-yellow">{warnEq} ⚠</span>}
                              {errEq === 0 && warnEq === 0 && <span className="badge badge-green">OK</span>}
                            </td>
                            <td>
                              {errCC > 0 && <span className="badge badge-red">{errCC} ✗</span>}
                              {errCC === 0 && <span className="badge badge-green">OK</span>}
                            </td>
                            <td>{g.temp_heladera ? <span className="mono" style={{ fontWeight: '700', color: ts2 === 'ok' ? 'var(--green)' : ts2 === 'warn' ? 'var(--yellow)' : 'var(--red)' }}>{g.temp_heladera}°C</span> : <span style={{ color: 'var(--text3)', fontSize: '10px' }}>—</span>}</td>
                            <td>
                              {g.navify && <span className="badge badge-blue" style={{ marginRight: '3px', fontSize: '9px' }}>NAV</span>}
                              {g.kern_ticket && <span className="badge" style={{ background: '#1a0f2e', color: '#c4b5fd', border: '1px solid #4c1d95', fontSize: '9px' }}>KERN</span>}
                              {!g.navify && !g.kern_ticket && <span style={{ color: 'var(--text3)', fontSize: '10px' }}>—</span>}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <button className="btn btn-ghost btn-sm" onClick={() => setViewGuardia(g)}>Ver</button>
                                {isAdmin && <button className="btn btn-danger btn-sm" onClick={() => deleteGuardia(g.id)}>✕</button>}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!showForm && tab === 'admin' && isAdmin && (
            <div>
              <div style={{ fontSize: '15px', fontWeight: '600', marginBottom: '14px' }}>⚙ Panel de Administración</div>
              <div className="report-panel">
                <h3>📊 Reporte mensual PDF — Incidencias</h3>
                <div className="month-selector">
                  <select style={{ width: 'auto' }} value={mesInc} onChange={e => setMesInc(+e.target.value)}>{MESES.map((m, i) => <option key={i} value={i}>{m}</option>)}</select>
                  <select style={{ width: 'auto' }} value={anioInc} onChange={e => setAnioInc(+e.target.value)}>{[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}</select>
                  <button className="btn-pdf" onClick={() => generateIncidenciasPDF(guardias, mesInc, anioInc)}>📥 Descargar PDF</button>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text2)' }}><strong style={{ color: 'var(--text)' }}>{filteredInc.length} incidencias</strong> en {MESES[mesInc]} {anioInc}</div>
              </div>
              {adminMsg && <div className="success-msg">{adminMsg}</div>}
              <div className="admin-grid">
                <div className="card">
                  <div className="card-header"><div className="card-title">➕ Crear usuario</div></div>
                  <div className="form-group"><label>Nombre completo</label><input value={newUserForm.name} onChange={e => setNewUserForm({ ...newUserForm, name: e.target.value })} placeholder="Ej: María García" /></div>
                  <div className="form-group"><label>Usuario</label><input value={newUserForm.username} onChange={e => setNewUserForm({ ...newUserForm, username: e.target.value })} placeholder="Ej: maria.garcia" /></div>
                  <div className="form-group"><label>Contraseña temporal</label><input value={newUserForm.password} onChange={e => setNewUserForm({ ...newUserForm, password: e.target.value })} /></div>
                  <div className="form-group"><label>Rol</label>
                    <select value={newUserForm.role} onChange={e => setNewUserForm({ ...newUserForm, role: e.target.value })}>
                      <option value="user">Usuario</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </div>
                  <button className="btn btn-primary" style={{ width: '100%' }} onClick={createUser}>Crear usuario</button>
                </div>
                <div className="card">
                  <div className="card-header"><div className="card-title">👥 Usuarios registrados</div></div>
                  {users.map(u => (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: '1px solid var(--border)' }}>
                      <div>
                        <div style={{ fontWeight: '600', fontSize: '12px' }}>{u.name}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text3)' }}>{u.username} · <span className={`badge ${u.role === 'admin' ? 'badge-blue' : 'badge-green'}`}>{u.role}</span></div>
                      </div>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => resetPass(u.id)}>Reset</button>
                        {u.id !== currentUser.id && <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u.id)}>✕</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {viewGuardia && (
            <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setViewGuardia(null) }}>
              <div className="overlay-card">
                <div className="overlay-header">
                  <div className="card-title">📋 Detalle del pase</div>
                  <button className="btn btn-ghost btn-sm" onClick={() => setViewGuardia(null)}>✕ Cerrar</button>
                </div>
                <div className="summary-box">{viewGuardia.msg}</div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
                  <button className="btn btn-green" onClick={() => window.open('https://web.whatsapp.com/send?text=' + encodeURIComponent(viewGuardia.msg), '_blank')}>📱 Reenviar WhatsApp</button>
                  <button className="btn btn-ghost" onClick={() => setViewGuardia(null)}>Cerrar</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && <div className="toast">{toast}</div>}

      <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js" />
      <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js" />

      <style>{`
        .app{display:flex;flex-direction:column;min-height:100vh}
        .topbar{background:var(--bg2);border-bottom:1px solid var(--border);padding:0 16px;height:54px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:100}
        .topbar-left{display:flex;align-items:center;gap:10px}
        .logo{font-size:14px;font-weight:700;color:var(--accent);display:flex;align-items:center;gap:7px}
        .logo-dot{width:7px;height:7px;background:var(--green);border-radius:50%;animation:pulse 2s infinite}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
        .topbar-right{display:flex;align-items:center;gap:8px}
        .user-badge{display:flex;align-items:center;gap:7px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:5px 10px;font-size:12px}
        .user-avatar{width:24px;height:24px;background:var(--blue-b);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:var(--blue)}
        .btn{cursor:pointer;border:none;border-radius:8px;font-family:'Syne',sans-serif;font-size:13px;font-weight:500;transition:all .15s}
        .btn-primary{background:var(--accent);color:#fff;padding:8px 14px}
        .btn-primary:hover{background:#3a7df6}
        .btn-ghost{background:transparent;color:var(--text2);padding:7px 11px;border:1px solid var(--border)}
        .btn-ghost:hover{background:var(--bg3);color:var(--text)}
        .btn-danger{background:var(--red-bg);color:var(--red);padding:5px 10px;border:1px solid var(--red-b)}
        .btn-sm{padding:4px 9px;font-size:11px}
        .btn-green{background:var(--green-bg);color:var(--green);padding:7px 14px;border:1px solid var(--green-b)}
        .btn-pdf{background:#1c0a2e;color:#a78bfa;padding:7px 13px;border:1px solid #4c1d95;cursor:pointer;border-radius:8px;font-family:'Syne',sans-serif;font-size:12px;font-weight:500}
        .main{flex:1;padding:16px;max-width:1400px;width:100%;margin:0 auto}
        .card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:14px}
        .card-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:8px}
        .card-title{font-size:13px;font-weight:600;color:var(--text);display:flex;align-items:center;gap:7px}
        .section-label{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:1px;margin-bottom:10px}
        .badge{display:inline-flex;align-items:center;gap:3px;padding:2px 7px;border-radius:5px;font-size:10px;font-weight:600}
        .badge-green{background:var(--green-bg);color:var(--green);border:1px solid var(--green-b)}
        .badge-yellow{background:var(--yellow-bg);color:var(--yellow);border:1px solid var(--yellow-b)}
        .badge-red{background:var(--red-bg);color:var(--red);border:1px solid var(--red-b)}
        .badge-blue{background:var(--blue-bg);color:var(--blue);border:1px solid var(--blue-b)}
        .form-group{margin-bottom:12px}
        .form-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
        @media(max-width:600px){.form-row{grid-template-columns:1fr}}
        .nav-tabs{display:flex;gap:3px;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:3px;margin-bottom:16px;flex-wrap:wrap}
        .nav-tab{cursor:pointer;border:none;background:transparent;color:var(--text2);padding:7px 12px;border-radius:7px;font-family:'Syne',sans-serif;font-size:12px;font-weight:500;transition:all .15s;white-space:nowrap}
        .nav-tab:hover{color:var(--text)}
        .nav-tab.active{background:var(--bg3);color:var(--text);border:1px solid var(--border2)}
        .summary-box{background:var(--bg);border:1px solid var(--border2);border-radius:10px;padding:14px;font-family:'JetBrains Mono',monospace;font-size:11px;line-height:1.9;color:var(--text);white-space:pre-wrap;word-break:break-word}
        .hist-table{width:100%;border-collapse:collapse}
        .hist-table th{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;padding:7px 10px;text-align:left;border-bottom:1px solid var(--border)}
        .hist-table td{padding:9px 10px;border-bottom:1px solid var(--border);font-size:11px;color:var(--text2);vertical-align:middle}
        .hist-table tr:hover td{background:var(--bg2);color:var(--text)}
        .hist-table tr:last-child td{border-bottom:none}
        .admin-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
        @media(max-width:700px){.admin-grid{grid-template-columns:1fr}}
        .datetime-bar{display:flex;align-items:center;gap:14px;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 14px;margin-bottom:16px;flex-wrap:wrap}
        .dt-label{font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.5px}
        .dt-value{font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:500;color:var(--accent)}
        .overlay{position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px}
        .overlay-card{background:var(--card2);border:1px solid var(--border2);border-radius:16px;padding:22px;max-width:700px;width:100%;max-height:87vh;overflow-y:auto}
        .overlay-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
        .stats-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:9px;margin-bottom:16px}
        .stat-card{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:11px;text-align:center}
        .stat-num{font-size:22px;font-weight:700;color:var(--accent);font-family:'JetBrains Mono',monospace}
        .stat-lbl{font-size:10px;color:var(--text2);margin-top:3px}
        .check-row{display:flex;align-items:center;gap:7px;cursor:pointer}
        .check-row input[type=checkbox]{width:15px;height:15px;accent-color:var(--accent);cursor:pointer}
        .check-label{font-size:13px;color:var(--text)}
        .toast{position:fixed;bottom:20px;right:20px;background:var(--green-bg);border:1px solid var(--green-b);color:var(--green);padding:11px 16px;border-radius:10px;font-size:12px;z-index:300;animation:slideIn .2s ease}
        @keyframes slideIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .equip-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:9px}
        .equip-card{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:11px;transition:border .15s}
        .equip-card.status-ok{border-color:var(--green-b)}
        .equip-card.status-warn{border-color:var(--yellow-b)}
        .equip-card.status-err{border-color:var(--red-b)}
        .equip-name{font-size:12px;font-weight:600;margin-bottom:3px;color:var(--text)}
        .equip-sub{font-size:10px;color:var(--text3);margin-bottom:7px}
        .status-select{display:flex;gap:3px;margin-bottom:7px;flex-wrap:wrap}
        .status-btn{cursor:pointer;border:1px solid var(--border);background:transparent;border-radius:5px;padding:3px 7px;font-size:10px;font-weight:600;color:var(--text2);font-family:'Syne',sans-serif}
        .status-btn.active-ok{background:var(--green-bg);border-color:var(--green-b);color:var(--green)}
        .status-btn.active-warn{background:var(--yellow-bg);border-color:var(--yellow-b);color:var(--yellow)}
        .status-btn.active-err{background:var(--red-bg);border-color:var(--red-b);color:var(--red)}
        .equip-obs{font-size:11px;background:var(--bg);border:1px solid var(--border);border-radius:5px;color:var(--text);padding:5px 7px;width:100%;outline:none;resize:none;min-height:36px;font-family:'Syne',sans-serif}
        .equip-dash-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:9px;margin-bottom:16px}
        .equip-dash-card{border-radius:11px;padding:13px;border:1px solid var(--border);background:var(--bg2)}
        .equip-dash-card.ok{border-color:var(--green-b);background:#051a0d}
        .equip-dash-card.warn{border-color:var(--yellow-b);background:#110a00}
        .equip-dash-card.err{border-color:var(--red-b);background:#130404}
        .equip-dash-name{font-size:12px;font-weight:700;color:var(--text);margin-bottom:4px}
        .equip-dash-status{font-size:13px;font-weight:700;margin-bottom:5px}
        .equip-dash-status.ok{color:var(--green)}
        .equip-dash-status.warn{color:var(--yellow)}
        .equip-dash-status.err{color:var(--red)}
        .equip-dash-meta{font-size:10px;color:var(--text3);line-height:1.6}
        .equip-summary-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:9px;margin-bottom:14px}
        .equip-sum-card{border-radius:10px;padding:11px;text-align:center;border:1px solid}
        .equip-sum-card.ok{background:var(--green-bg);border-color:var(--green-b)}
        .equip-sum-card.warn{background:var(--yellow-bg);border-color:var(--yellow-b)}
        .equip-sum-card.err{background:var(--red-bg);border-color:var(--red-b)}
        .equip-sum-num{font-size:26px;font-weight:700;font-family:'JetBrains Mono',monospace}
        .equip-sum-card.ok .equip-sum-num{color:var(--green)}
        .equip-sum-card.warn .equip-sum-num{color:var(--yellow)}
        .equip-sum-card.err .equip-sum-num{color:var(--red)}
        .equip-sum-lbl{font-size:10px;margin-top:2px}
        .equip-sum-card.ok .equip-sum-lbl{color:var(--green)}
        .equip-sum-card.warn .equip-sum-lbl{color:var(--yellow)}
        .equip-sum-card.err .equip-sum-lbl{color:var(--red)}
        .temp-card{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:13px;margin-bottom:12px}
        .temp-card-title{font-size:12px;font-weight:600;color:var(--text);margin-bottom:10px;display:flex;align-items:center;gap:7px}
        .temp-input-wrap{display:flex;align-items:center;gap:8px}
        .temp-input{width:120px!important;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:600;text-align:center}
        .temp-unit{font-size:16px;font-weight:600;color:var(--text2)}
        .temp-badge{padding:4px 10px;border-radius:6px;font-size:11px;font-weight:700}
        .temp-badge.ok{background:var(--green-bg);color:var(--green);border:1px solid var(--green-b)}
        .temp-badge.warn{background:var(--yellow-bg);color:var(--yellow);border:1px solid var(--yellow-b)}
        .temp-badge.err{background:var(--red-bg);color:var(--red);border:1px solid var(--red-b)}
        .weekend-grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}
        @media(max-width:650px){.weekend-grid{grid-template-columns:1fr}}
        .portales-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-bottom:14px}
        @media(max-width:560px){.portales-grid{grid-template-columns:1fr}}
        .portal-banner{border-radius:10px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:9px}
        .portal-banner.navify{background:#0c1e47;border:1px solid #1e3a8a}
        .portal-banner.kern{background:#1a0f2e;border:1px solid #4c1d95}
        .portal-info h3{font-size:12px;font-weight:600;margin-bottom:2px}
        .portal-banner.navify .portal-info h3{color:#93c5fd}
        .portal-banner.kern .portal-info h3{color:#c4b5fd}
        .portal-info p{font-size:10px;opacity:.75;color:var(--text2)}
        .btn-portal{padding:7px 12px;border-radius:7px;border:none;cursor:pointer;font-family:'Syne',sans-serif;font-size:11px;font-weight:600;text-decoration:none;white-space:nowrap;display:inline-block}
        .btn-portal.navify{background:#1d4ed8;color:#fff}
        .btn-portal.kern{background:#5b21b6;color:#fff}
        .incidencia-section{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px}
        .incidencia-header{display:flex;align-items:center;gap:7px;margin-bottom:9px;font-size:12px;font-weight:600}
        .incidencia-header.navify{color:#93c5fd}
        .incidencia-header.kern{color:#c4b5fd}
        .credit-banner{background:linear-gradient(135deg,#0a1628,#111e3a);border:1px solid var(--border2);border-radius:12px;padding:12px 16px;margin-bottom:16px;display:flex;align-items:center;gap:12px}
        .credit-icon{font-size:26px;flex-shrink:0}
        .credit-text h3{font-size:12px;font-weight:600;color:var(--text);margin-bottom:2px}
        .credit-text p{font-size:11px;color:var(--text2)}
        .credit-text span{color:var(--accent);font-weight:600}
        .login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center}
        .login-card{background:var(--card2);border:1px solid var(--border2);border-radius:16px;padding:36px;width:100%;max-width:390px}
        .login-logo{text-align:center;margin-bottom:24px}
        .login-logo h1{font-size:21px;font-weight:700;color:var(--accent)}
        .login-inst{font-size:12px;color:var(--text2);margin-top:4px;line-height:1.5}
        .login-credit{margin-top:18px;padding-top:14px;border-top:1px solid var(--border);text-align:center;font-size:11px;color:var(--text3);line-height:1.7}
        .login-credit strong{color:var(--text2)}
        .error-msg{background:var(--red-bg);border:1px solid var(--red-b);color:var(--red);border-radius:8px;padding:9px 11px;font-size:12px;margin-bottom:12px}
        .success-msg{background:var(--green-bg);border:1px solid var(--green-b);color:var(--green);border-radius:8px;padding:9px 11px;font-size:12px;margin-bottom:12px}
        .info-tip{background:var(--blue-bg);border:1px solid var(--blue-b);border-radius:7px;padding:9px 11px;margin-bottom:12px;font-size:11px;color:var(--blue)}
        .report-panel{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:14px}
        .report-panel h3{font-size:13px;font-weight:600;color:var(--text);margin-bottom:12px;display:flex;align-items:center;gap:8px}
        .month-selector{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
      `}</style>
    </>
  )
}
