import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { Search, Plus, XCircle, CheckCircle2, AlertTriangle } from 'lucide-react';

const ESTADOS = [
  { value: '', label: 'Todos' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'confirmado', label: 'Confirmado' },
  { value: 'rechazado', label: 'Rechazado' },
  { value: 'completado', label: 'Completado' },
];

function EstadoBadge({ value }) {
  const map = {
    pendiente: { b: '#2d2d2d', c: '#f0f0f0' },
    confirmado: { b: '#0a3d2e', c: '#b7f7d0' },
    rechazado: { b: '#3b0a0a', c: '#ffb0b0' },
    completado: { b: '#0a2f56', c: '#b7d7ff' },
  };
  const st = map[value] || map.pendiente;
  return (
    <span
      style={{
        padding: '4px 8px',
        borderRadius: 999,
        background: st.b,
        color: st.c,
        fontSize: 12,
        textTransform: 'capitalize',
        border: '1px solid #222',
      }}
    >
      {value || '—'}
    </span>
  );
}

export default function Orders() {
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const pushToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 2200);
  };

  // useCallback para evitar recrear la función en cada renderizado
  const fetchList = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/pedidos/');
      setRows(Array.isArray(data) ? data : data.results || []);
    } catch {
      pushToast('error', 'No se pudo cargar el listado.');
    } finally {
      setLoading(false);
    }
  }, []); // sin dependencias porque no usa nada externo que cambie

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  // Debounce para el buscador
  const [qDebounced, setQDebounced] = useState('');
  const tRef = useRef();
  useEffect(() => {
    clearTimeout(tRef.current);
    tRef.current = setTimeout(() => setQDebounced(q.trim().toLowerCase()), 250);
    return () => clearTimeout(tRef.current);
  }, [q]);

  const filtered = useMemo(() => {
    let data = rows;
    if (estado) data = data.filter((r) => r.estado === estado);
    if (!qDebounced) return data;
    return data.filter((r) =>
      [r.id, r.cliente_nombre, r.estado]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(qDebounced))
    );
  }, [rows, qDebounced, estado]);

  const cancelar = async (id) => {
    if (!window.confirm(`¿Cancelar el pedido #${id}?`)) return;
    try {
      await axios.post(`/api/pedidos/${id}/cancelar/`);
      pushToast('success', `Pedido #${id} cancelado.`);
      fetchList(); // reuse la misma función
    } catch (e) {
      const m = e?.response?.data
        ? JSON.stringify(e.response.data)
        : 'No se pudo cancelar.';
      pushToast('error', m);
    }
  };

  return (
    <Layout>
      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      <div className="card">
        <div className="emp-header">
          <div>
            <h3>Pedidos</h3>
            <p className="muted">Listado de pedidos.</p>
          </div>
          <div className="emp-actions" style={{ gap: 10 }}>
            <div className="emp-search">
              <Search size={16} />
              <input
                placeholder="Buscar por #, cliente o estado…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <select
              className="select-clean"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              style={{ minWidth: 160 }}
              title="Filtrar por estado"
            >
              {ESTADOS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <Link to="/pedidos/nuevo" className="btn">
              <Plus size={16} style={{ verticalAlign: '-2px' }} /> Nuevo pedido
            </Link>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente</th>
                <th>Evento</th>
                <th>Devolución</th>
                <th>Estado</th>
                <th>Total</th>
                <th style={{ width: 230 }}></th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan="7" className="muted">
                    Cargando…
                  </td>
                </tr>
              )}

              {!loading &&
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button
                        className="linklike"
                        onClick={() => navigate(`/pedidos/${r.id}`)}
                        title="Ver detalle"
                      >
                        #{r.id}
                      </button>
                    </td>
                    <td>{r.cliente_nombre || r.cliente}</td>
                    <td>
                      {r.fecha_hora_evento
                        ? new Date(r.fecha_hora_evento).toLocaleString()
                        : '—'}
                    </td>
                    <td>
                      {r.fecha_hora_devolucion
                        ? new Date(r.fecha_hora_devolucion).toLocaleString()
                        : '—'}
                    </td>
                    <td>
                      <EstadoBadge value={r.estado} />
                    </td>
                    <td>
                      ${Number(r.total ?? 0).toLocaleString()}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn-outline"
                          onClick={() => navigate(`/pedidos/${r.id}`)}
                        >
                          Ver detalle
                        </button>
                        <button
                          className="btn-outline"
                          onClick={() => navigate(`/pedidos/${r.id}/editar`)}
                        >
                          Editar
                        </button>
                        {(r.estado === 'pendiente' || r.estado === 'confirmado') && (
                          <button
                            className="btn-outline danger"
                            onClick={() => cancelar(r.id)}
                          >
                            <XCircle size={14} /> Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan="7" className="muted">
                    Sin resultados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}

