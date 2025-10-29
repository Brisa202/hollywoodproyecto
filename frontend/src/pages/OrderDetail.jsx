// src/pages/OrderDetail.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { ArrowLeft, AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';

function Badge({ children }) {
  const color =
    {
      pendiente: '#a78bfa',
      confirmado: '#60a5fa',
      cancelado: '#f87171',
      rechazado: '#f87171',
      entregado: '#34d399',
      completado: '#34d399',
    }[String(children || '').toLowerCase()] || '#9ca3af';

  return (
    <span
      style={{
        background: '#111',
        border: `1px solid ${color}`,
        color,
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 12,
        textTransform: 'capitalize',
      }}
    >
      {children}
    </span>
  );
}

// --- normalizador robusto de ítems ---
const normalizeItems = (raw) => {
  if (!raw) return [];
  const arr =
    raw.detalles ||
    raw.items ||
    raw.detalles_pedido ||
    raw.detalle ||
    raw.lineas ||
    [];

  return (arr || []).map((it) => {
    const nombre =
      it.producto_nombre ??
      it.producto_name ??
      it.producto_label ??
      it.producto_titulo ??
      it.producto?.nombre ??
      it.producto ??
      it.nombre ??
      `#${it.producto_id || it.id || ''}`;

    const cantidad = Number(
      it.cantidad ?? it.qty ?? it.cant ?? it.unidades ?? 0
    );

    const precio = Number(
      it.precio_unit ??
      it.precio ??
      it.unit_price ??
      it.valor_unit ??
      0
    );

    return {
      id: it.id || `${nombre}-${cantidad}-${precio}`,
      nombre,
      cantidad,
      precio,
    };
  });
};

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState(null);

  const pushToast = (type, m) => {
    setToast({ type, m });
    setTimeout(() => setToast(null), 2200);
  };

  // 👇 Eliminamos showPago/showCargo y estados relacionados,
  // porque pago y cargos ya NO se registran desde Pedido.

  const fetchData = async () => {
    try {
      const { data } = await axios.get(`/api/pedidos/${id}/`);
      setData(data);
      setMsg('');
    } catch (e) {
      setMsg('No se pudo cargar el pedido.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ítems normalizados
  const items = useMemo(() => normalizeItems(data || {}), [data]);

  // totales para PEDIDO
  const totales = useMemo(() => {
    if (!data) {
      return { total: 0, senia: 0, saldoEstimado: 0 };
    }

    // total viene del backend (Pedido.total),
    // pero si no viene, lo calculamos nosotros con los ítems
    const sumItems = items.reduce(
      (acc, it) => acc + it.cantidad * it.precio,
      0
    );
    const total = Number(data.total ?? sumItems ?? 0);
    const senia = Number(data.senia ?? 0);

    // saldo estimado en este momento del pedido:
    // todavía sin multas ni pagos finales.
    const saldoEstimado = total - senia;
    return { total, senia, saldoEstimado };
  }, [data, items]);

  // cambiar estado del pedido
  const changeEstado = async (estado) => {
    try {
      // OJO: si tu backend ya no permite PATCH en Pedido acá,
      // calmamente podés borrar todo este bloque y el <select>.
      await axios.patch(`/api/pedidos/${id}/`, { estado });
      pushToast('ok', `Estado actualizado a ${estado}.`);
      fetchData();
    } catch {
      pushToast('err', 'No se pudo actualizar el estado.');
    }
  };

  const alquilerId = data?.alquiler_id || data?.alquiler?.id;

  return (
    <Layout>
      {toast && (
        <div
          className={`toast ${
            toast.type === 'ok' ? 'success' : 'error'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertTriangle size={16} />
          )}
          <span>{toast.m}</span>
        </div>
      )}

      <div className="card">
        <div className="form-header">
          <Link to="/pedidos" className="backlink">
            <ArrowLeft size={16} /> Volver
          </Link>
          <h3 style={{ margin: '0 0 0 8px' }}>Pedido #{id}</h3>

          {/* Selector de estado (podés quitarlo entero si ya no querés editar estado desde acá) */}
          <div
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Badge>{data?.estado || '—'}</Badge>
            <select
              className="select-clean"
              value={data?.estado || 'pendiente'}
              onChange={(e) => changeEstado(e.target.value)}
              style={{ width: 160 }}
            >
              <option value="pendiente">Pendiente</option>
              <option value="confirmado">Confirmado</option>
              <option value="cancelado">Cancelado</option>
              <option value="entregado">Entregado</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="muted">Cargando…</p>
        ) : data ? (
          <div style={{ display: 'grid', gap: 16 }}>
            {/* cabecera pedido */}
            <div className="events">
              <div>
                <b>Cliente:</b>{' '}
                {data.cliente_nombre ||
                  data.cliente_display ||
                  data.cliente ||
                  `#${data.cliente}`}
              </div>
              <div>
                <b>Evento:</b>{' '}
                {data.fecha_hora_evento
                  ? new Date(
                      data.fecha_hora_evento
                    ).toLocaleString()
                  : '—'}
              </div>
              <div>
                <b>Devolución:</b>{' '}
                {data.fecha_hora_devolucion
                  ? new Date(
                      data.fecha_hora_devolucion
                    ).toLocaleString()
                  : '—'}
              </div>
              <div>
                <b>Forma de pago seña:</b>{' '}
                {data.forma_pago || '—'}
              </div>
              <div>
                <b>Comprobante seña:</b>{' '}
                {data.comprobante_url ? (
                  <a
                    href={data.comprobante_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    abrir <ExternalLink size={14} />
                  </a>
                ) : data.comprobante_file ? (
                  <a
                    href={data.comprobante_file}
                    target="_blank"
                    rel="noreferrer"
                  >
                    archivo <ExternalLink size={14} />
                  </a>
                ) : (
                  '—'
                )}
              </div>

              {alquilerId && (
                <div>
                  <b>Alquiler generado:</b>{' '}
                  <Link to={`/alquileres/${alquilerId}/editar`}>
                    #{alquilerId} (abrir)
                  </Link>
                </div>
              )}
            </div>

            {/* tabla de ítems reservados */}
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Cant.</th>
                    <th>Precio unit.</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {items.length > 0 ? (
                    items.map((det) => (
                      <tr key={det.id}>
                        <td>{det.nombre}</td>
                        <td>{det.cantidad}</td>
                        <td>
                          $
                          {Number(det.precio).toLocaleString()}
                        </td>
                        <td>
                          $
                          {(
                            Number(det.precio) *
                            Number(det.cantidad)
                          ).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="4" className="muted">
                        Sin ítems.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* totales del pedido (sin cargos/pagos finales) */}
            <div
              className="card"
              style={{ border: '1px solid #e9eaee' }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                }}
              >
                <div>
                  <div>
                    <b>Total ítems:</b>{' '}
                    ${totales.total.toLocaleString()}
                  </div>
                  <div>
                    <b>Seña recibida:</b>{' '}
                    ${totales.senia.toLocaleString()}
                  </div>
                </div>

                <div
                  style={{
                    justifySelf: 'end',
                    textAlign: 'right',
                  }}
                >
                  <div style={{ fontSize: 22 }}>
                    <b>Saldo estimado:</b>{' '}
                    ${totales.saldoEstimado.toLocaleString()}
                  </div>
                  <div
                    className="muted"
                    style={{
                      fontSize: 12,
                      lineHeight: 1.3,
                      marginTop: 4,
                    }}
                  >
                    El saldo final y los cargos extra
                    se definen en el alquiler.
                  </div>
                </div>
              </div>
            </div>

            {/* acciones */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {alquilerId && (
                <button
                  className="btn"
                  onClick={() =>
                    navigate(
                      `/alquileres/${alquilerId}/editar`
                    )
                  }
                >
                  Ver / cerrar alquiler
                </button>
              )}

              <button
                className="btn"
                style={{
                  background: '#333',
                  color: '#eee',
                }}
                onClick={() => navigate('/pedidos')}
              >
                Volver a la lista
              </button>
            </div>

            {msg && <p className="muted">{msg}</p>}
          </div>
        ) : (
          <p className="muted">No encontrado.</p>
        )}
      </div>

      {/* 👇 IMPORTANTE: sacamos los modales de pago y cargo.
          Eso ahora va en AlquilerDetail.jsx */}
    </Layout>
  );
}
