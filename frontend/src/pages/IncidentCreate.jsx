import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { ArrowLeft } from 'lucide-react';
import { confirm, success, error } from './alerts'; // 👈 alertas unificadas

const TIPOS = [
  { value: 'irreparable', label: 'Daño irreparable (rotura, pérdida)' },
  { value: 'reparable',   label: 'Daño reparable (se repone/limpia)' },
];

export default function IncidentCreate(){
  const navigate = useNavigate();

  // selects en cascada
  const [alquileres, setAlquileres] = useState([]);
  const [alquilerId, setAlquilerId] = useState('');
  const [detalles, setDetalles] = useState([]);
  const [detId, setDetId] = useState('');

  // resto del formulario
  const [tipo, setTipo] = useState('irreparable');
  const [cantidad, setCantidad] = useState(1);
  const [descripcion, setDescripcion] = useState('');

  const [saving, setSaving] = useState(false);

  // info para topes
  const [abiertos, setAbiertos] = useState([]); // incidentes abiertos del det seleccionado

  // 1) cargar alquileres
  useEffect(()=>{
    (async ()=>{
      try{
        const { data } = await axios.get('/api/alquileres/', { params:{ ordering: '-id' }});
        setAlquileres(Array.isArray(data) ? data : (data.results || []));
      }catch{/* noop */}
    })();
  }, []);

  // 2) al cambiar alquiler → cargar detalles
  useEffect(()=>{
    setDetId('');
    setDetalles([]);
    if(!alquilerId) return;
    (async ()=>{
      try{
        const { data } = await axios.get('/api/det-alquileres/', { params:{ alquiler: alquilerId }});
        setDetalles(Array.isArray(data) ? data : (data.results || []));
      }catch{/* noop */}
    })();
  }, [alquilerId]);

  // 3) al cambiar detalle → traer incidentes abiertos de ese detalle para calcular disponible
  useEffect(()=>{
    setAbiertos([]);
    if(!detId) return;
    (async ()=>{
      try{
        const { data } = await axios.get('/api/incidentes/', { params:{ det_alquiler: detId }});
        const arr = Array.isArray(data) ? data : (data.results || []);
        setAbiertos(arr.filter(x => x.estado_incidente !== 'resuelto'));
      }catch{/* noop */}
    })();
  }, [detId]);

  // cálculo de disponible máximo
  const maxDisponible = useMemo(()=>{
    const det = detalles.find(d => String(d.id) === String(detId));
    if(!det) return 0;
    const usados = abiertos.reduce((acc, it) => acc + Number(it.cantidad_afectada || 0), 0);
    return Math.max(0, Number(det.cantidad || 0) - usados);
  }, [detalles, detId, abiertos]);

  const onSubmit = async (e) => {
    e.preventDefault();

    // Validaciones con alertas
    if(!alquilerId || !detId){
      await error({ title: 'Faltan datos', message: 'Seleccioná el alquiler y el ítem.' });
      return;
    }
    if(maxDisponible <= 0){
      await error({ title: 'Sin disponibilidad', message: 'Ese ítem ya no tiene disponibilidad para incidentar.' });
      return;
    }
    const cant = Number(cantidad);
    if(!Number.isInteger(cant) || cant <= 0){
      await error({ title: 'Cantidad inválida', message: 'La cantidad afectada debe ser un entero mayor a 0.' });
      return;
    }
    if(cant > maxDisponible){
      await error({ title: 'Excede disponible', message: `No podés incidentar más de ${maxDisponible}.` });
      return;
    }

    try{
      setSaving(true);
      await axios.post('/api/incidentes/', {
        det_alquiler: Number(detId),
        tipo_incidente: tipo,
        cantidad_afectada: cant,
        descripcion
      });

      // invalida dashboard
      const bc = new BroadcastChannel('dashboard');
      bc.postMessage('invalidate'); bc.close();

      // éxito con 2 opciones
      const goList = await confirm({
        title: 'Incidente registrado',
        okText: 'Volver a la lista',
        cancelText: 'Registrar otro',
        tone: 'success',
      });

      if (goList) {
        navigate('/incidentes', { replace:true, state:{ created:true } });
      } else {
        // reset parciales
        setDetId('');
        setAbiertos([]);
        setTipo('irreparable');
        setCantidad(1);
        setDescripcion('');
      }
    }catch(err){
      const m = err?.response?.data ? JSON.stringify(err.response.data) : err.message;
      await error({ title: 'No se pudo registrar', message: m });
    }finally{
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="card">
        <div className="form-header">
          <Link to="/incidentes" className="backlink"><ArrowLeft size={16}/> Volver</Link>
          <h3 style={{margin:'0 0 0 8px'}}>Registrar incidente</h3>
        </div>

        <form onSubmit={onSubmit} style={{display:'grid', gap:16, marginTop:12, maxWidth:720}}>
          {/* Alquiler */}
          <label className="underline-field">
            <small className="muted">Alquiler</small>
            <select
              className="select-clean"
              value={alquilerId}
              onChange={e=>setAlquilerId(e.target.value)}
              aria-label="Alquiler"
            >
              <option value="">— Seleccionar alquiler —</option>
              {alquileres.map(a=>(
                <option key={a.id} value={a.id}>
                  #{a.id} · {a.cliente || 'sin cliente'}
                </option>
              ))}
            </select>
          </label>

          {/* Ítem del alquiler */}
          <label className="underline-field">
            <small className="muted">Ítem</small>
            <select
              className="select-clean"
              value={detId}
              disabled={!alquilerId}
              onChange={e=>setDetId(e.target.value)}
              aria-label="Ítem del alquiler"
            >
              <option value="">— Seleccionar ítem —</option>
              {detalles.map(d=>(
                <option key={d.id} value={d.id}>
                  #{d.id} · {d.producto_nombre || `Prod ${d.producto}`} · x{d.cantidad}
                </option>
              ))}
            </select>
          </label>

          {/* Tipo de daño y cantidad */}
          <div style={{display:'grid', gap:12, gridTemplateColumns:'1fr 160px'}}>
            <label className="underline-field">
              <small className="muted">Tipo de incidente</small>
              <select className="select-clean" value={tipo} onChange={e=>setTipo(e.target.value)} aria-label="Tipo de incidente">
                {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label className="underline-field">
              <small className="muted">Cantidad afectada</small>
              <input
                type="number"
                min="1"
                max={Math.max(0, maxDisponible) || undefined}
                value={cantidad}
                onChange={e=>setCantidad(e.target.value)}
                aria-label="Cantidad afectada"
              />
            </label>
          </div>

          {!!detId && (
            <small className="muted">
              Disponible para incidentar: <b>{maxDisponible}</b>
            </small>
          )}

          {/* Descripción */}
          <label className="underline-field">
            <small className="muted">Descripción (opcional)</small>
            <textarea
              rows={3}
              value={descripcion}
              onChange={e=>setDescripcion(e.target.value)}
              aria-label="Descripción"
              style={{width:'100%', background:'transparent', border:0, outline:'none', color:'var(--text)', padding:'12px 2px'}}
            />
          </label>

          <div style={{display:'flex', gap:8}}>
            <button className="btn" disabled={saving}>{saving ? 'Registrando…' : 'Registrar'}</button>
            <Link to="/incidentes" className="btn" style={{background:'#333', color:'#eee'}}>Cancelar</Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}

