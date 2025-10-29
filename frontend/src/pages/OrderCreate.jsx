import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { ArrowLeft, Plus, Trash2, Upload } from 'lucide-react';

export default function OrderCreate() {
  const navigate = useNavigate();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);

  const [clienteId, setClienteId] = useState('');
  const [evento, setEvento] = useState('');
  const [devolucion, setDevolucion] = useState('');
  const [estado, setEstado] = useState('pendiente'); // solo UI, no se envía
  const [senia, setSenia] = useState('');
  const [formaPago, setFormaPago] = useState(''); // ⬅️ vacío para requerir selección y burbuja
  const [comprobante, setComprobante] = useState(null);
  const [comprobanteUrl, setComprobanteUrl] = useState('');

  const [items, setItems] = useState([]);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [errs, setErrs] = useState({});
  const [itemErrs, setItemErrs] = useState([]);

  // --- helpers de errores: limpiar error de cabecera / por fila ---
  const clearErr = (name) =>
    setErrs(prev => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });

  const clearItemErr = (idx, key) =>
    setItemErrs(prev => {
      const arr = [...(prev || [])];
      const row = { ...(arr[idx] || {}) };
      if (key) delete row[key];
      if (Object.keys(row).length === 0) arr[idx] = undefined;
      else arr[idx] = row;
      return arr;
    });

  // cargar clientes y productos al montar
  useEffect(() => {
    (async () => {
      try {
        const [{ data: cl }, { data: pr }] = await Promise.all([
          axios.get('/api/clientes/'),
          axios.get('/api/productos/'),
        ]);
        setClientes(Array.isArray(cl) ? cl : (cl.results || []));
        setProductos(Array.isArray(pr) ? pr : (pr.results || []));
      } catch (e) {
        console.error('Error cargando clientes o productos:', e);
      }
    })();
  }, []);

  // helpers para las filas de productos en el pedido
  const addItem = () => {
    setItems([
      ...items,
      { producto: null, cantidad: 1, precio_unit: '', producto_nombre: '' },
    ]);
    clearErr('items');
    setMsg('');
  };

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
    clearItemErr(idx, 'producto');
    clearErr('items');
    setMsg('');
  };

  // total del pedido en pantalla
  const total = useMemo(() => {
    return items.reduce((acc, it) => {
      const q = Number(it.cantidad || 0);
      const pu = Number(it.precio_unit || 0);
      return acc + q * pu;
    }, 0);
  }, [items]);

  // validación antes de mandar (reglas de negocio)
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
      ) {
        er.cantidad = 'Cant. > 0.';
      }
      if (it.precio_unit === '' || Number(it.precio_unit) < 0) {
        er.precio_unit = 'Precio ≥ 0.';
      }

      const p = productos.find((x) => x.id === Number(it.producto));
      if (p) {
        const disp =
          p.stock_disponible ??
          Math.max(0, (p.stock ?? 0) - (p.stock_reservado ?? 0));
        if (Number(it.cantidad) > disp) {
          er.cantidad = `No puede superar disponible (${disp}).`;
        }
      }

      if (Object.keys(er).length) eRows[idx] = er;
    });

    return { e, eRows };
  };

  // submit corregido con debug
  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg('');

    // correr validaciones locales
    const { e: eCab, eRows } = validate();
    setErrs(eCab);
    setItemErrs(eRows || []);
    if (Object.keys(eCab).length || (eRows && eRows.length)) {
      setMsg('Revisá los campos marcados.');
      return;
    }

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
      form.append('forma_pago', formaPago || 'efectivo');
      if (comprobanteUrl.trim()) form.append('comprobante_url', comprobanteUrl.trim());
      if (comprobante) form.append('comprobante_file', comprobante);
      form.append('items', JSON.stringify(itemsPayload));

      const resp = await axios.post('/api/pedidos/crear/', form);
      console.log('Respuesta OK:', resp.data);

      navigate('/pedidos', { replace: true, state: { created: true } });
    } catch (err) {
      console.error('Error al crear pedido:', err);
      let backendMsg = err.message;
      if (err.response && err.response.data) backendMsg = JSON.stringify(err.response.data);
      setMsg(`No se pudo crear el pedido. ${backendMsg}`);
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
          <h3 style={{ margin: '0 0 0 8px' }}>Nuevo pedido</h3>
        </div>

        <form
          onSubmit={onSubmit}
          style={{ display: 'grid', gap: 16, marginTop: 12, maxWidth: 980 }}
        >
          {/* Cliente */}
          <label className="underline-field">
            <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Cliente</div>
            <select
              className="select-clean"
              value={clienteId}
              onChange={(e) => {
                setClienteId(e.target.value);
                clearErr('cliente');
                setMsg('');
              }}
              style={errs.cliente ? { borderColor: '#ff5252' } : undefined}
              /* burbuja nativa */
              required
              onInvalid={(e) => e.target.setCustomValidity('Seleccioná un cliente.')}
              onInput={(e) => e.target.setCustomValidity('')}
            >
              <option value="">— Seleccionar cliente —</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.apellido}{' '}
                  {c.documento ? `(${c.documento})` : ''}
                </option>
              ))}
            </select>
            {errs.cliente && (
              <div className="error-text">{errs.cliente}</div>
            )}
          </label>

          {/* Fechas */}
          <div className="two-cols">
            <label className="underline-field">
              <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Fecha y hora del evento</div>
              <input
                type="datetime-local"
                value={evento}
                onChange={(e) => {
                  setEvento(e.target.value);
                  clearErr('evento');
                  clearErr('fechas');
                  setMsg('');
                }}
                style={(errs.evento || errs.fechas) ? { borderColor: '#ff5252' } : undefined}
                /* burbuja nativa */
                required
                onInvalid={(e) => e.target.setCustomValidity('Indicá fecha/hora del evento.')}
                onInput={(e) => e.target.setCustomValidity('')}
              />
              {errs.evento && (
                <div className="error-text">{errs.evento}</div>
              )}
            </label>
            <label className="underline-field">
              <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Fecha y hora de devolución</div>
              <input
                type="datetime-local"
                value={devolucion}
                onChange={(e) => {
                  setDevolucion(e.target.value);
                  clearErr('devolucion');
                  clearErr('fechas');
                  setMsg('');
                }}
                style={(errs.devolucion || errs.fechas) ? { borderColor: '#ff5252' } : undefined}
                /* burbuja nativa */
                required
                onInvalid={(e) => e.target.setCustomValidity('Indicá fecha/hora de devolución.')}
                onInput={(e) => e.target.setCustomValidity('')}
              />
              {(errs.devolucion || errs.fechas) && (
                <div className="error-text">
                  {errs.devolucion || errs.fechas}
                </div>
              )}
            </label>
          </div>

          {/* Estado (solo UI, no se envía todavía) */}
          <label className="underline-field">
            <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Estado (solo visual)</div>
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
                      Math.max(
                        0,
                        (p?.stock ?? 0) - (p?.stock_reservado ?? 0)
                      );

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
                            onChange={(e) => onSelectProd(idx, e.target.value)}
                            style={er.producto ? { borderColor: '#ff5252' } : undefined}
                          >
                            <option value="">
                              — Seleccionar —
                            </option>
                            {productos.map((pOpt) => (
                              <option key={pOpt.id} value={pOpt.id}>
                                {pOpt.nombre} — $
                                {Number(
                                  pOpt.precio
                                ).toLocaleString()}
                              </option>
                            ))}
                          </select>
                          {er.producto && (
                            <div className="error-text">
                              {er.producto}
                            </div>
                          )}
                        </td>

                        <td className="muted">
                          {p ? disp : '—'}
                        </td>

                        <td>
                          <input
                            type="number"
                            min="1"
                            value={it.cantidad}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              let nuevaCant = Math.max(1, raw);
                              if (p && !isNaN(disp)) {
                                nuevaCant = Math.min(nuevaCant, disp);
                              }
                              updItem(idx, { cantidad: nuevaCant });
                              clearItemErr(idx, 'cantidad');
                              setMsg('');
                            }}
                            style={{ width: '100%', ...(er.cantidad ? { borderColor: '#ff5252' } : {}) }}
                          />
                          {er.cantidad && (
                            <div className="error-text">
                              {er.cantidad}
                            </div>
                          )}
                        </td>

                        <td>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={it.precio_unit}
                            onChange={(e) => {
                              updItem(idx, { precio_unit: e.target.value });
                              clearItemErr(idx, 'precio_unit');
                              setMsg('');
                            }}
                            style={{ width: '100%', ...(er.precio_unit ? { borderColor: '#ff5252' } : {}) }}
                          />
                          {er.precio_unit && (
                            <div className="error-text">
                              {er.precio_unit}
                            </div>
                          )}
                        </td>

                        <td>
                          ${sub.toLocaleString()}
                        </td>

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

                  {items.length === 0 && (
                    <tr>
                      <td colSpan="6" className="muted">
                        Agregá productos…
                      </td>
                    </tr>
                  )}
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
              <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Seña</div>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Seña"
                value={senia}
                onChange={(e) => {
                  setSenia(e.target.value);
                  clearErr('senia');
                  setMsg('');
                }}
                style={errs.senia ? { borderColor: '#ff5252' } : undefined}
                /* burbuja nativa */
                required
                onInvalid={(e) => e.target.setCustomValidity('Ingresá una seña (usá 0 si no hay).')}
                onInput={(e) => e.target.setCustomValidity('')}
              />
              {errs.senia && <div className="error-text">{errs.senia}</div>}
            </label>
            <label className="underline-field">
              <div className="label" style={{ fontWeight: 600, marginBottom: 6 }}>Método de pago</div>
              <select
                className="select-clean"
                value={formaPago}
                onChange={(e) => {
                  setFormaPago(e.target.value);
                  clearErr('formaPago');
                  setMsg('');
                }}
                style={errs.formaPago ? { borderColor: '#ff5252' } : undefined}
                /* burbuja nativa */
                required
                onInvalid={(e) => e.target.setCustomValidity('Seleccioná un método de pago.')}
                onInput={(e) => e.target.setCustomValidity('')}
              >
                <option value="">— Seleccioná —</option>
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">
                  Transferencia
                </option>
                <option value="tarjeta">Tarjeta</option>
              </select>
              {errs.formaPago && <div className="error-text">{errs.formaPago}</div>}
            </label>
          </div>

          {/* Comprobante */}
          <div className="two-cols">
            <label className="underline-field">
              <input
                type="url"
                placeholder="URL del comprobante (opcional)"
                value={comprobanteUrl}
                onChange={(e) =>
                  setComprobanteUrl(e.target.value)
                }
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
                {comprobante
                  ? comprobante.name
                  : 'Subí comprobante (opcional)'}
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
              {saving ? 'Creando…' : 'Guardar pedido'}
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

