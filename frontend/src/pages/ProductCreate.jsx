// src/pages/ProductCreate.jsx
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { CATEGORIAS } from './products/categories';
import { ArrowLeft } from 'lucide-react';
import { inSet, isNonNegNumber, isRequired, isURL } from '../utils/validators';
import { confirm, success, error } from './alerts'; // 👈 alertas unificadas

export default function ProductCreate(){
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [categoria, setCategoria] = useState('vajilla');
  const [precio, setPrecio] = useState('');
  const [stock, setStock] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [activo, setActivo] = useState(true);

  // solo lectura (cuando edita)
  const [stockReservado, setStockReservado] = useState(0);
  const [stockDisponible, setStockDisponible] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errs, setErrs] = useState({});

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const { data } = await axios.get(`/api/productos/${id}/`);
        setNombre(data.nombre || '');
        setDescripcion(data.descripcion || '');
        setCategoria(data.categoria || 'vajilla');
        setPrecio(String(data.precio ?? ''));
        setStock(String(data.stock ?? ''));
        setImagenUrl(data.imagen_url || '');
        setActivo(Boolean(data.activo));
        setStockReservado(Number(data.stock_reservado || 0));
        setStockDisponible(Number(data.stock_disponible || 0));
      } catch (e) {
        await error({ title: 'Error', message: 'No se pudo cargar el producto.' });
      }
    })();
  }, [id, isEdit]);

  if (!isAdmin) {
    return (
      <Layout>
        <div className="card"><h3>Acceso restringido</h3>
          <p className="muted">Solo los administradores pueden gestionar productos.</p>
        </div>
      </Layout>
    );
  }

  const validate = () => {
    const e = {};
    const CAT_VALUES = CATEGORIAS.map(c=>c.value);
    if (!isRequired(nombre)) e.nombre = 'Nombre requerido.';
    if (!inSet(categoria, CAT_VALUES)) e.categoria = 'Categoría inválida.';
    if (!isNonNegNumber(precio)) e.precio = 'Precio debe ser ≥ 0.';
    if (!isNonNegNumber(stock)) e.stock = 'Stock debe ser ≥ 0.';
    if (imagenUrl && !isURL(imagenUrl)) e.imagen_url = 'URL de imagen inválida (http/https).';
    return e;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const eMap = validate();
    setErrs(eMap);
    if(Object.keys(eMap).length) return;

    try {
      setLoading(true);
      const payload = {
        nombre,
        descripcion,
        categoria,
        precio: Number(precio || 0),
        stock: Number(stock || 0),
        imagen_url: imagenUrl,
        activo,
      };

      if (!isEdit) {
        await axios.post('/api/productos/', payload);

        // invalidate dashboard
        const bc = new BroadcastChannel('dashboard');
        bc.postMessage('invalidate'); bc.close();

        // éxito con dos opciones
        const goList = await confirm({
          title: 'Producto creado correctamente',
          okText: 'Volver a la lista',
          cancelText: 'Crear otro',
          tone: 'success',
        });

        if (goList) {
          navigate('/productos', { replace:true, state: { created:true, name: nombre } });
        } else {
          // reset rápido
          setNombre('');
          setDescripcion('');
          setCategoria('vajilla');
          setPrecio('');
          setStock('');
          setImagenUrl('');
          setActivo(true);
          setErrs({});
        }
      } else {
        await axios.patch(`/api/productos/${id}/`, payload);

        // invalidate dashboard
        const bc = new BroadcastChannel('dashboard');
        bc.postMessage('invalidate'); bc.close();

        await success({ title: 'Cambios guardados', message: '' });
        navigate('/productos', { replace:true, state: { updated:true, name: nombre } });
      }
    } catch (err) {
      const m = err?.response?.data ? JSON.stringify(err.response.data) : err.message;
      await error({ title: 'Operación fallida', message: m });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="card">
        <div className="form-header">
          <Link to="/productos" className="backlink"><ArrowLeft size={16}/> Volver</Link>
          <h3 style={{margin:'0 0 0 8px'}}>{isEdit ? 'Editar producto' : 'Añadir producto'}</h3>
        </div>

        <form onSubmit={onSubmit} style={{display:'grid', gap:16, marginTop:12, maxWidth:840}}>
          <div className="two-cols">
            <label className={`underline-field ${errs.nombre?'field-error':''}`}>
              <small className="muted">Nombre</small>
              <input
                type="text"
                value={nombre}
                onChange={e=>setNombre(e.target.value)}
                aria-label="Nombre del producto"
              />
            </label>
            {errs.nombre && <div className="error-text">{errs.nombre}</div>}

            <label className={`underline-field ${errs.categoria?'field-error':''}`}>
              <small className="muted">Categoría</small>
              <select value={categoria} onChange={e=>setCategoria(e.target.value)} className="select-clean" aria-label="Categoría">
                {CATEGORIAS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </label>
            {errs.categoria && <div className="error-text">{errs.categoria}</div>}
          </div>

          <label className="underline-field">
            <small className="muted">Descripción</small>
            <textarea
              rows={3}
              style={{width:'100%', background:'transparent', border:0, outline:'none', color:'var(--text)', padding:'12px 2px'}}
              value={descripcion}
              onChange={e=>setDescripcion(e.target.value)}
              aria-label="Descripción del producto"
            />
          </label>

          <div className="two-cols">
            <label className={`underline-field ${errs.precio?'field-error':''}`}>
              <small className="muted">Precio</small>
              <input
                type="number" step="0.01" min="0"
                value={precio} onChange={e=>setPrecio(e.target.value)}
                aria-label="Precio"
              />
            </label>
            {errs.precio && <div className="error-text">{errs.precio}</div>}

            <label className={`underline-field ${errs.stock?'field-error':''}`}>
              <small className="muted">Stock (real)</small>
              <input
                type="number" step="1" min="0"
                value={stock} onChange={e=>setStock(e.target.value)}
                aria-label="Stock real"
              />
            </label>
            {errs.stock && <div className="error-text">{errs.stock}</div>}
          </div>

          {isEdit && (
            <div className="two-cols">
              <div className="stat-box">
                <div className="muted">Reservado</div>
                <div className="stat-value">{stockReservado}</div>
              </div>
              <div className="stat-box">
                <div className="muted">Disponible</div>
                <div className="stat-value">{stockDisponible}</div>
              </div>
            </div>
          )}

          <div className="two-cols" style={{alignItems:'start'}}>
            <label className={`underline-field ${errs.imagen_url?'field-error':''}`} style={{gridColumn:'1 / span 1'}}>
              <small className="muted">URL de la imagen (opcional)</small>
              <input
                type="url"
                value={imagenUrl}
                onChange={e=>setImagenUrl(e.target.value)}
                aria-label="URL de imagen"
              />
            </label>
            {errs.imagen_url && <div className="error-text">{errs.imagen_url}</div>}

            <div style={{border:'1px dashed #333', borderRadius:12, minHeight:160, display:'grid', placeItems:'center', overflow:'hidden'}}>
              {imagenUrl
                ? <img src={imagenUrl} alt="preview" style={{width:'100%', maxHeight:240, objectFit:'contain'}} />
                : <span className="muted">Preview de la imagen</span>}
            </div>
          </div>

          <label style={{display:'flex', alignItems:'center', gap:10}}>
            <input type="checkbox" checked={activo} onChange={e=>setActivo(e.target.checked)} />
            Activo
          </label>

          <div style={{display:'flex', gap:8}}>
            <button className="btn" disabled={loading}>
              {loading ? (isEdit ? 'Guardando…' : 'Creando…') : (isEdit ? 'Guardar cambios' : 'Guardar producto')}
            </button>
            <Link to="/productos" className="btn" style={{background:'#333', color:'#eee'}}>Cancelar</Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}

