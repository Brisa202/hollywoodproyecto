import { useEffect, useRef, useState } from 'react';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { DollarSign, Boxes, Hourglass, AlertTriangle, ChevronRight } from 'lucide-react';

const Stat = ({ Icon, title, value, loading }) => (
  <div className="card stat">
    <div className="stat-ic"><Icon size={20} strokeWidth={2.4} /></div>
    <div>
      <small>{title}</small>
      <h3>{loading ? '···' : (value ?? '—')}</h3>
    </div>
  </div>
);

const Event = ({ tone='ok', title, refid, time, amount, badge }) => (
  <div className="event">
    <div className={'event-dot '+tone} />
    <div className="event-body">
      <div className="event-title">
        {title} {refid && <span className="ref">{refid}</span>}
      </div>
      <small className="muted">{time}</small>
    </div>
    {badge && <span className="badge">{badge}</span>}
    {amount && <b className="amount">{amount}</b>}
    <ChevronRight size={16} className="muted" />
  </div>
);

const POLL_MS = 15000; // refresco cada 15s

export default function Dashboard(){
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const timerRef = useRef(null);
  const bcRef = useRef(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setErr('');
      const [m, a] = await Promise.all([
        axios.get('/api/metrics/summary/', { params: { _t: Date.now() } }),
        axios.get('/api/activity/recent/', { params: { _t: Date.now() } }),
      ]);
      setStats(m.data || {});
      setActivity(Array.isArray(a.data?.items) ? a.data.items : []);
    } catch (e) {
      setErr(e?.response?.status === 401
        ? 'Tu sesión expiró. Inicia sesión nuevamente.'
        : 'No pudimos cargar el panel.');
      setStats({});
      setActivity([]);
    } finally {
      setLoading(false);
    }
  };

  const startPolling = () => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (document.visibilityState === 'visible') fetchAll();
    }, POLL_MS);
  };

  useEffect(() => {
    fetchAll();
    startPolling();

    // Refetch al volver a la pestaña
    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchAll();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Canal para invalidar desde formularios (Pedidos/Incidentes)
    bcRef.current = new BroadcastChannel('dashboard');
    bcRef.current.onmessage = (ev) => {
      if (ev?.data === 'invalidate') fetchAll();
    };

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timerRef.current);
      bcRef.current?.close();
    };
  }, []);

  return (
    <Layout>
      <div className="grid">
        <Stat Icon={DollarSign}    title="Ingresos del Mes"    value={stats?.ingresos_mes}        loading={loading} />
        <Stat Icon={Hourglass}     title="Pedidos Pendientes"  value={stats?.pedidos_pendientes}  loading={loading} />
        <Stat Icon={Boxes}         title="Alquileres (total)"  value={stats?.alquileres_total}    loading={loading} />
        <Stat Icon={AlertTriangle} title="Incidentes Abiertos" value={stats?.incidentes_abiertos} loading={loading} />
      </div>

      <div className="card">
        <div className="row-between">
          <h3>Resumen de Actividad Reciente</h3>
          <button className="btn btn-sm" onClick={fetchAll} disabled={loading}>
            {loading ? 'Actualizando…' : 'Actualizar'}
          </button>
        </div>

        {err && <p className="error" style={{marginTop:8}}>{err}</p>}

        <div className="events">
          {loading && activity.length === 0 && <p className="muted">Cargando…</p>}
          {!loading && activity.length === 0 && !err && <p className="muted">Sin actividad.</p>}
          {activity.map((ev,i)=>(
            <Event key={i} tone={ev.tone} title={ev.title} refid={ev.ref} time={ev.time} amount={ev.amount} badge={ev.badge} />
          ))}
        </div>
      </div>
    </Layout>
  );
}


