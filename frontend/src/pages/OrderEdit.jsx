import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { ArrowLeft, Plus, Trash2, Upload } from 'lucide-react';

export default function OrderEdit() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);

  const [clienteId, setClienteId] = useState('');
  const [evento, setEvento] = useState('');
  const [devolucion, setDevolucion] = useState('');
  const [estado, setEstado] = useState('');
  const [senia, setSenia] = useState('');
  const [formaPago, setFormaPago] = useState('');
  const [comprobante, setComprobante] = useState(null);
  const [comprobanteUrl, setComprobanteUrl] = useState('');

  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errs, setErrs] = useState({});
  const [itemErrs, setItemErrs] = useState([]);

  // Cargar clientes, productos y pedido a editar al montar
  useEffect(() => {
    (async () => {
      try {
        const [{ data: cl }, { data: pr }, { data: pedido }] = await Promise.all([
          axios.get('/api/clientes/'),
          axios.get('/api/productos/'),
          axios.get(`/api/pedidos/${id}/`),
        ]);
        
        setClientes(Array.isArray(cl) ? cl : (cl.results || []));
        setProductos(Array.isArray(pr) ? pr : (pr.results || []));
        
        // Cargar datos del pedido
        setClienteId(pedido.cliente.id);
        setEvento(pedido.fecha_hora_evento);
        setDevolucion(pedido.fecha_hora_devolucion);
        setEstado(pedido.estado);
        setSenia(pedido.senia);
        setFormaPago(pedido.forma_pago);
        setComprobanteUrl(pedido.comprobante_url);
        setComprobante(pedido.comprobante_file);
        setItems(pedido.detalles.map((det) => ({
          producto: det.producto.id,
          cantidad: det.cantidad,
          precio_unit: det.precio_unit,
          producto_nombre: det.producto_nombre
        })));
      } catch (e) {
        console.error('Error cargando clientes, productos o pedido:', e);
        setMsg('Error al cargar los datos.');
      }
    })();
  }, [id]);

  const addItem = () =>
    setItems([
      ...items,
      { producto: null, cantidad: 1, precio_unit: '', producto_nombre: '' },
    ]);

  const rmItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const updItem = (idx, patch) =>
    setItems(items.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  const onSelectProd = (idx, pid) => {
    const p = productos.find((pr) => pr.id === Number(pid));
    const disponible =
      p?.stock_disponible ??
      Math.max(0, (p?.stock ?? 0) - (p?.stock_reservado ?? 0));
    const nextCant = Math.min(
      Number(items[idx]?.cantidad || 1),
      disponible || 1
    );
    updItem(idx, {
      producto: p?.id ?? null,
      producto_nombre: p?.nombre ?? '',
      precio_unit: p ? String(p.precio) : '',
      cantidad: nextCant < 1 ? 1 : nextCant,
    });
  };

  const total = items.reduce((acc, it) => {
    const q = Number(it.cantidad || 0);
    const pu = Number(it.precio_unit || 0);
    return acc + q * pu;
  }, 0);

  const validate = () => {
    const e = {};
    const eRows = [];

    if (!clienteId) e.cliente = 'Seleccioná un cliente.';
    if (!evento) e.evento = 'Indicá fecha/hora del evento.';
    if (!devolucion) e.devolucion = 'Indicá fecha/hora de devolución.';

    if (evento && devolucion) {
      const ev = new Date(evento);
      const dev = new Date(devolucion);
      if (!(ev instanceof Date && !isNaN(ev)) || !(dev instanceof Date && !isNaN(dev))) {
        e.fechas = 'Fechas inválidas.';
      } else if (dev <= ev) {
        e.devolucion = 'La devolución debe ser posterior al evento.';
      }
    }

    if (items.length === 0) e.items = 'Agregá al menos un producto.';

    items.forEach((it, idx) => {
      const er = {};
      if (!it.producto) er.producto = 'Seleccioná un producto.';
      if (
        !Number.isInteger(Number(it.cantidad)) ||
        Number(it.cantidad) <= 0
      )
        er.cantidad = 'Cant. > 0.';
      if (it.precio_unit === '' || Number(it.precio_unit) < 0)
        er.precio_unit = 'Precio ≥ 0.';

      const p = productos.find((x) => x.id === Number(it.producto));
      if (p) {
        const disp =
          p.stock_disponible ??
          Math.max(0, (p.stock ?? 0) - (p.stock_reservado ?? 0));
        if (Number(it.cantidad) > disp)
          er.cantidad = `No puede superar disponible (${disp}).`;
      }

      if (Object.keys(er).length) eRows[idx] = er;
    });

    return { e, eRows };
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg('');

    const { e: eCab, eRows } = validate();
    setErrs(eCab);
    setItemErrs(eRows || []);
    if (Object.keys(eCab).length || (eRows && eRows.length)) return;

    try {
      setSaving(true);

      const itemsPayload = items.map((it) => ({
        producto_id: Number(it.producto),
        cantidad: Number(it.cantidad),
      }));

      const form = new FormData();

      form.append('cliente_id', String(clienteId));
      form.append('fecha_hora_evento', new Date(evento).toISOString());
      form.append('fecha_hora_devolucion', new Date(devolucion).toISOString());
      form.append('senia', String(Number(senia || 0)));
      form.append('forma_pago', formaPago || '');
      if (comprobanteUrl.trim()) form.append('comprobante_url', comprobanteUrl.trim());
      if (comprobante) form.append('comprobante_file', comprobante);
      form.append('items', JSON.stringify(itemsPayload));

      await axios.patch(`/api/pedidos/${id}/`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      navigate('/pedidos', { replace: true, state: { updated: true } });
    } catch (err) {
      const m = err?.response?.data ? JSON.stringify(err.response.data) : err.message;
      setMsg(`No se pudo actualizar el pedido. ${m}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout>
      <div className="card">
        <div className="form-header">
          <Link to="/pedidos" className="backlink">
            <ArrowLeft size={16} /> Volver
          </Link>
          <h3 style={{ margin: '0 0 0 8px' }}>Editar pedido</h3>
        </div>

        <form
          onSubmit={onSubmit}
          style={{ display: 'grid', gap: 16, marginTop: 12, maxWidth: 980 }}
        >
          {/* Cliente */}
          <label className="underline-field">
            <select
              className="select-clean"
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
            >
              <option value="">— Seleccionar cliente —</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.apellido}{' '}
                  {c.documento ? `(${c.documento})` : ''}
                </option>
              ))}
            </select>
            {errs.cliente && <div className="error-text">{errs.cliente}</div>}
          </label>

          {/* Fechas */}
          <div className="two-cols">
            <label className="underline-field">
              <input
                type="datetime-local"
                value={evento}
                onChange={(e) => setEvento(e.target.value)}
              />
              {errs.evento && <div className="error-text">{errs.evento}</div>}
            </label>
            <label className="underline-field">
              <input
                type="datetime-local"
                value={devolucion}
                onChange={(e) => setDevolucion(e.target.value)}
              />
              {(errs.devolucion || errs.fechas) && (
                <div className="error-text">
                  {errs.devolucion || errs.fechas}
                </div>
              )}
            </label>
          </div>

          {/* Estado */}
          <label className="underline-field">
            <select
              className="select-clean"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            >
              <option value="pendiente">Pendiente</option>
              <option value="confirmado">Confirmado</option>
              <option value="cancelado">Cancelado</option>
              <option value="entregado">Entregado</option>
            </select>
          </label>

          {/* Ítems */}
          <div className="card" style={{ border: '1px dashed #ccc' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <h4 style={{ marginTop: 0 }}>Productos</h4>
              <button
                type="button"
                className="btn"
                onClick={addItem}
              >
                <Plus size={16} /> Agregar
              </button>
            </div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Disp.</th>
                    <th>Cantidad</th>
                    <th>Precio unit.</th>
                    <th>Subtotal</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const p = productos.find(
                      (x) => x.id === Number(it.producto)
                    );
                    const disp =
                      p?.stock_disponible ??
                      Math.max(0, (p?.stock ?? 0) - (p?.stock_reservado ?? 0));
                    const sub =
                      (Number(it.cantidad || 0) *
                        Number(it.precio_unit || 0)) ||
                      0;
                    const er = itemErrs[idx] || {};
                    return (
                      <tr key={idx}>
                        <td>
                          <select
                            className="select-clean"
                            value={it.producto || ''}
                            onChange={(e) =>
                              onSelectProd(idx, e.target.value)
                            }
                          >
                            <option value="">— Seleccionar —</option>
                            {productos.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nombre} — ${Number(p.precio).toLocaleString()}
                              </option>
                            ))}
                          </select>
                          {er.producto && (
                            <div className="error-text">{er.producto}</div>
                          )}
                        </td>
                        <td className="muted">{p ? disp : '—'}</td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            value={it.cantidad}
                            onChange={(e) =>
                              updItem(idx, {
                                cantidad: Math.max(1, Number(e.target.value)),
                              })
                            }
                            style={{ width: '100%' }}
                          />
                          {er.cantidad && (
                            <div className="error-text">{er.cantidad}</div>
                          )}
                        </td>
                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={it.precio_unit}
                            onChange={(e) =>
                              updItem(idx, {
                                precio_unit: e.target.value,
                              })
                            }
                            style={{ width: '100%' }}
                          />
                          {er.precio_unit && (
                            <div className="error-text">{er.precio_unit}</div>
                          )}
                        </td>
                        <td>${sub.toLocaleString()}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-outline danger"
                            onClick={() => rmItem(idx)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {errs.items && (
                <div className="error-text" style={{ marginTop: 8 }}>
                  {errs.items}
                </div>
              )}
            </div>
          </div>

          {/* Seña + forma de pago */}
          <div className="two-cols">
            <label className="underline-field">
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Seña"
                value={senia}
                onChange={(e) => setSenia(e.target.value)}
              />
            </label>
            <label className="underline-field">
              <select
                className="select-clean"
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value)}
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
                <option value="tarjeta">Tarjeta</option>
              </select>
            </label>
          </div>

          {/* Comprobante */}
          <div className="two-cols">
            <label className="underline-field">
              <input
                type="url"
                placeholder="URL del comprobante (opcional)"
                value={comprobanteUrl}
                onChange={(e) => setComprobanteUrl(e.target.value)}
              />
            </label>
            <label
              className="underline-field"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setComprobante(e.target.files?.[0] || null)
                }
              />
              <span
                className="muted"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Upload size={14} />{' '}
                {comprobante ? comprobante.name : 'Subí comprobante (opcional)'}
              </span>
            </label>
          </div>

          {/* Total */}
          <div
            className="card"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <div className="muted">Total productos</div>
            <div style={{ fontWeight: 700 }}>
              ${total.toLocaleString()}
            </div>
          </div>

          {/* Botones */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" disabled={saving}>
              {saving ? 'Actualizando…' : 'Guardar cambios'}
            </button>
            <Link
              to="/pedidos"
              className="btn"
              style={{
                background: '#333',
                color: '#eee',
              }}
            >
              Cancelar
            </Link>
          </div>

          {msg && (
            <p
              style={{
                marginTop: 8,
                color: '#ff7a7a',
              }}
            >
              {msg}
            </p>
          )}
        </form>
      </div>
    </Layout>
  );
}
