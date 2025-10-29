// src/pages/Products.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Plus, Search, Pencil, Trash2, Eye, ListOrdered } from 'lucide-react';
import { confirm, success, error } from './alerts'; // alertas unificadas

export default function Products(){
  const { isAdmin } = useAuth();
  const navigate = useNavigate();

  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [details, setDetails] = useState(null);

  // Modal de reservas por producto
  const [resvOpen, setResvOpen] = useState(false);
  const [resvLoading, setResvLoading] = useState(false);
  const [resvErr, setResvErr] = useState('');
  const [resvRows, setResvRows] = useState([]);
  const [resvProd, setResvProd] = useState(null); // {id, nombre}

  const fetchList = async () => {
    try {
      const { data } = await axios.get('/api/productos/');
      setRows(Array.isArray(data) ? data : (data.results || []));
      setErr('');
    } catch {
      setErr('No se pudo cargar el listado.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(()=>{ fetchList(); }, []);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return rows.filter(r =>
      [r.nombre, r.descripcion, r.categoria_display]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(t))
    );
  }, [rows, q]);

  const askDelete = async (id) => {
    const ok = await confirm({
      title: 'Eliminar producto',
      message: 'Esta acción no se puede deshacer. ¿Deseás continuar?',
      okText: 'Eliminar',
      cancelText: 'Cancelar',
      tone: 'warn',
    });
    if (!ok) return;
    doDelete(id);
  };

  const doDelete = async (id) => {
    try {
      await axios.delete(`/api/productos/${id}/`);

      // invalidar dashboard
      const bc = new BroadcastChannel('dashboard');
      bc.postMessage('invalidate'); bc.close();

      await fetchList();
      await success({ title: 'Producto eliminado', message: '' });
    } catch (e) {
      // Mensaje específico desde el backend (pedidos/alquileres/incidentes abiertos)
      const server = e?.response?.data?.detail || e?.response?.data;
      const msg =
        typeof server === 'string' && server.length
          ? server
          : 'No se pudo eliminar este producto porque está en un pedido o tiene movimientos asociados.';
      await error({ title: 'No se pudo eliminar', message: msg });
    }
  };

  const openDetails = async (id) => {
    try {
      const { data } = await axios.get(`/api/productos/${id}/`);
      setDetails(data);
      setDetailsOpen(true);
    } catch {
      await error({ title: 'Error', message: 'No se pudo obtener el detalle.' });
    }
  };

  // === RESERVAS ===
  const openReservas = async (prod) => {
    setResvProd({ id: prod.id, nombre: prod.nombre });
    setResvOpen(true);
    setResvLoading(true);
    setResvErr('');
    setResvRows([]);

    try {
      // Espera un endpoint: GET /api/productos/:id/reservas/
      // Respuesta sugerida (array): { origen: 'pedido'|'alquiler', id_origen, cliente, cantidad, inicio, fin, estado }
      const { data } = await axios.get(`/api/productos/${prod.id}/reservas/`);
      const arr = Array.isArray(data) ? data : (data.results || []);
      setResvRows(arr);
    } catch (e) {
      const server = e?.response?.data?.detail || e?.message || 'No se pudo cargar el desglose de reservas.';
      setResvErr(typeof server === 'string' ? server : 'No se pudo cargar el desglose de reservas.');
    } finally {
      setResvLoading(false);
    }
  };

  const totalReservado = (rowsArr) =>
    rowsArr.reduce((acc, r) => acc + Number(r.cantidad || 0), 0);

  return (
    <Layout>
      <div className="card">
        <div className="emp-header">
          <div>
            <h3>Gestión de Productos</h3>
            <p className="muted">Escribí para buscar. Recién entonces se mostrará la información.</p>
          </div>
          <div className="emp-actions">
            <div className="emp-search">
              <Search size={16} />
              <div style={{display:'grid'}}>
                <small className="muted">Buscar por nombre, descripción o categoría</small>
                <input
                  placeholder=""
                  value={q}
                  onChange={e=>setQ(e.target.value)}
                  aria-label="Buscar productos"
                />
              </div>
            </div>
            {isAdmin && (
              <Link to="/productos/nuevo" className="btn">
                <Plus size={16} style={{verticalAlign:'-2px'}} /> Agregar un nuevo producto
              </Link>
            )}
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Imagen</th>
                <th>Nombre</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Reservado</th>
                <th>Disp.</th>
                <th style={{width:260}}></th>
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan="8" className="muted">Cargando…</td></tr>}

              {!loading && !q.trim() && (
                <tr>
                  <td colSpan="8" className="muted">
                    Para proteger datos, la información no se muestra hasta que escribas un término de búsqueda.
                  </td>
                </tr>
              )}

              {!loading && q.trim() && err && <tr><td colSpan="8" className="muted">{err}</td></tr>}
              {!loading && q.trim() && !err && filtered.length === 0 && (
                <tr><td colSpan="8" className="muted">Sin resultados para “{q}”.</td></tr>
              )}

              {!loading && q.trim() && !err && filtered.map(r => (
                <tr key={r.id}>
                  <td>
                    {r.imagen_url
                      ? <img src={r.imagen_url} alt="" style={{width:44, height:44, objectFit:'cover', borderRadius:8, border:'1px solid #222'}} />
                      : <span className="muted">—</span>
                    }
                  </td>
                  <td>{r.nombre}</td>
                  <td>{r.categoria_display}</td>
                  <td>${Number(r.precio).toLocaleString()}</td>
                  <td>{r.stock}</td>
                  <td>
                    <button
                      type="button"
                      className="link-like"
                      title="Ver reservas"
                      onClick={()=>openReservas(r)}
                      disabled={!Number(r.stock_reservado)}
                      style={{ cursor: Number(r.stock_reservado) ? 'pointer' : 'default' }}
                    >
                      {r.stock_reservado ?? 0}
                    </button>
                  </td>
                  <td>{r.stock_disponible ?? Math.max((r.stock||0)-(r.stock_reservado||0),0)}</td>
                  <td>
                    <div className="row-actions">
                      <button className="btn-outline" onClick={()=>openDetails(r.id)}><Eye size={14}/> Ver detalles</button>
                      <button className="btn-outline" onClick={()=>openReservas(r)}><ListOrdered size={14}/> Ver reservas</button>
                      {isAdmin && (
                        <>
                          <button className="btn-outline" onClick={()=>navigate(`/productos/${r.id}/editar`)}><Pencil size={14}/> Editar</button>
                          <button className="btn-outline danger" onClick={()=>askDelete(r.id)}><Trash2 size={14}/> Borrar</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal detalles */}
      {detailsOpen && details && (
        <>
          <div className="modal-overlay" onClick={()=>setDetailsOpen(false)} />
          <div className="modal" style={{maxWidth: '720px', width:'min(720px, 96vw)'}}>
            <h4 style={{marginTop:0}}>Detalle del producto</h4>
            <div className="events" style={{marginTop:10}}>
              <div><b>Nombre:</b> {details.nombre}</div>
              <div><b>Categoría:</b> {details.categoria_display}</div>
              <div><b>Precio:</b> ${Number(details.precio).toLocaleString()}</div>
              <div><b>Stock:</b> {details.stock}</div>
              <div><b>Reservado:</b> {details.stock_reservado ?? 0}</div>
              <div><b>Disponible:</b> {details.stock_disponible ?? Math.max((details.stock||0)-(details.stock_reservado||0),0)}</div>
              <div><b>Imagen:</b> {details.imagen_url ? <a href={details.imagen_url} target="_blank" rel="noreferrer">abrir</a> : '—'}</div>
              <div><b>Descripción:</b><br/>{details.descripcion || '—'}</div>
              <div><b>Estado:</b> {details.activo ? 'Activo' : 'Inactivo'}</div>
              {details.created_at && <div className="muted">Creado: {new Date(details.created_at).toLocaleString()}</div>}
            </div>
            <div className="modal-actions" style={{marginTop:16, display:'flex', gap:8}}>
              <button className="btn" onClick={()=>openReservas(details)}><ListOrdered size={16} style={{verticalAlign:'-2px'}}/> Ver reservas</button>
              <button className="btn" style={{background:'#333', color:'#eee'}} onClick={()=>setDetailsOpen(false)}>Cerrar</button>
            </div>
          </div>
        </>
      )}

      {/* Modal reservas por producto */}
      {resvOpen && (
        <>
          <div className="modal-overlay" onClick={()=>setResvOpen(false)} />
          <div className="modal" style={{maxWidth: '840px', width:'min(840px, 96vw)'}}>
            <h4 style={{marginTop:0}}>Reservas de: {resvProd?.nombre || `Producto #${resvProd?.id}`}</h4>

            {resvLoading && <p className="muted">Cargando reservas…</p>}
            {!resvLoading && resvErr && <p className="muted">{resvErr}</p>}

            {!resvLoading && !resvErr && (
              <>
                {resvRows.length === 0 ? (
                  <p className="muted">Este producto no tiene reservas activas.</p>
                ) : (
                  <div className="table-wrap" style={{marginTop:8}}>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Origen</th>
                          <th>ID</th>
                          <th>Cliente</th>
                          <th>Cantidad</th>
                          <th>Inicio</th>
                          <th>Fin</th>
                          <th>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {resvRows.map((r, i) => (
                          <tr key={i}>
                            <td>{r.origen === 'pedido' ? 'Pedido' : (r.origen === 'alquiler' ? 'Alquiler' : (r.origen || '—'))}</td>
                            <td>#{r.id_origen ?? r.id ?? '—'}</td>
                            <td>{r.cliente || '—'}</td>
                            <td>{r.cantidad ?? 0}</td>
                            <td>{r.inicio ? new Date(r.inicio).toLocaleString() : '—'}</td>
                            <td>{r.fin ? new Date(r.fin).toLocaleString() : '—'}</td>
                            <td>{r.estado || '—'}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan={3} style={{textAlign:'right'}}><b>Total reservado</b></td>
                          <td><b>{totalReservado(resvRows)}</b></td>
                          <td colSpan={3}></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            <div className="modal-actions" style={{marginTop:16}}>
              <button className="btn" style={{background:'#333', color:'#eee'}} onClick={()=>setResvOpen(false)}>Cerrar</button>
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}


