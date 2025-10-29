import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import axios from '../api/axios';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

import { isEmail, isRequired, isDniOrCuit, isPhone } from '../utils/validators';
import { confirm, success, error } from './alerts'; // ↳ ajusta ruta si es necesario

export default function ClientForm(){
  const { isAdmin } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();

  const initialForm = {
    nombre:'', apellido:'', documento:'', telefono:'', email:'', direccion:'', notas:'', activo:true
  };

  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving]   = useState(false);
  const [msg, setMsg]         = useState('');
  const [errs, setErrs]       = useState({});

  useEffect(()=>{
    if(!id) return;
    (async ()=>{
      try{
        const { data } = await axios.get(`/api/clientes/${id}/`);
        setForm({ ...data });
      }catch{
        setMsg('No se pudo cargar el cliente.');
      }finally{
        setLoading(false);
      }
    })();
  }, [id]);

  const onChange = (k,v)=> { setForm(s=>({...s, [k]:v})); setErrs(e=>({...e, [k]:undefined})); };

  const validate = () => {
    const e = {};
    if(!isRequired(form.nombre)) e.nombre = 'Nombre requerido.';
    if(!isEmail(form.email)) e.email = 'Email inválido.';
    if(!isDniOrCuit(form.documento, false)) e.documento = 'Documento debe ser DNI (7–8 dígitos) o CUIT válido (11).';
    if(!isPhone(form.telefono)) e.telefono = 'Teléfono inválido.';
    return e;
  };

  const onSubmit = async (e) => {
    e.preventDefault(); setMsg('');
    const eMap = validate(); setErrs(eMap);
    if(Object.keys(eMap).length) return;

    try{
      setSaving(true);
      if(id){
        await axios.patch(`/api/clientes/${id}/`, form);
        await success({ title: 'Cambios guardados', message: '' });
        navigate('/clientes', { replace:true });
      } else {
        await axios.post('/api/clientes/', form);
        const goList = await confirm({
          title: 'Cliente creado correctamente',
          okText: 'Volver a la lista',
          cancelText: 'Crear otro',
          tone: 'success',
        });
        if (goList) {
          navigate('/clientes', { replace:true });
        } else {
          setForm(initialForm);
        }
        const bc = new BroadcastChannel('dashboard');
        bc.postMessage('invalidate'); bc.close();
      }
    }catch(err){
      const m = err?.response?.data ? JSON.stringify(err.response.data) : err.message;
      setMsg('');
      await error({ title: 'No se pudo guardar', message: m });
    }finally{
      setSaving(false);
    }
  };

  if(!isAdmin) {
    return (
      <Layout>
        <div className="card">
          <h3>Acceso restringido</h3>
          <p className="muted">Solo administradores pueden gestionar clientes.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="card">
        <div className="form-header">
          <Link to="/clientes" className="backlink"><ArrowLeft size={16}/> Volver</Link>
          <h3 style={{margin:'0 0 0 8px'}}>{id ? 'Editar cliente' : 'Nuevo cliente'}</h3>
        </div>

        {loading ? <p className="muted">Cargando…</p> : (
          <form onSubmit={onSubmit} style={{display:'grid', gap:16, marginTop:12, maxWidth:720}}>
            <div style={{display:'grid', gap:12, gridTemplateColumns:'1fr 1fr'}}>
              <label className={`underline-field ${errs.nombre?'field-error':''}`}>
                <small className="muted">Nombre</small>
                <input
                  value={form.nombre}
                  onChange={e=>onChange('nombre', e.target.value)}
                  placeholder=""
                  aria-label="Nombre"
                />
              </label>
              {errs.nombre && <div className="error-text">{errs.nombre}</div>}

              <label className="underline-field">
                <small className="muted">Apellido</small>
                <input
                  value={form.apellido}
                  onChange={e=>onChange('apellido', e.target.value)}
                  placeholder=""
                  aria-label="Apellido"
                />
              </label>
            </div>

            <div style={{display:'grid', gap:12, gridTemplateColumns:'1fr 1fr'}}>
              <label className={`underline-field ${errs.documento?'field-error':''}`}>
                <small className="muted">DNI / CUIT</small>
                <input
                  inputMode="numeric" pattern="[0-9\-\.]*"
                  value={form.documento}
                  onChange={e=>onChange('documento', e.target.value)}
                  placeholder=""
                  aria-label="DNI o CUIT"
                />
              </label>
              {errs.documento && <div className="error-text">{errs.documento}</div>}

              <label className={`underline-field ${errs.telefono?'field-error':''}`}>
                <small className="muted">Teléfono</small>
                <input
                  value={form.telefono}
                  onChange={e=>onChange('telefono', e.target.value)}
                  placeholder=""
                  aria-label="Teléfono"
                />
              </label>
              {errs.telefono && <div className="error-text">{errs.telefono}</div>}
            </div>

            <label className={`underline-field ${errs.email?'field-error':''}`}>
              <small className="muted">Email</small>
              <input
                value={form.email}
                onChange={e=>onChange('email', e.target.value)}
                type="email"
                placeholder=""
                aria-label="Email"
              />
            </label>
            {errs.email && <div className="error-text">{errs.email}</div>}

            <label className="underline-field">
              <small className="muted">Dirección</small>
              <input
                value={form.direccion}
                onChange={e=>onChange('direccion', e.target.value)}
                placeholder=""
                aria-label="Dirección"
              />
            </label>

            <label className="underline-field">
              <small className="muted">Notas</small>
              <textarea
                rows={3}
                value={form.notas}
                onChange={e=>onChange('notas', e.target.value)}
                placeholder=""
                aria-label="Notas"
                style={{width:'100%', background:'transparent', border:0, outline:'none', color:'var(--text)', padding:'12px 2px'}}
              />
            </label>

            <div style={{display:'flex', gap:8}}>
              <button className="btn" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
              <Link to="/clientes" className="btn" style={{background:'#333', color:'#eee'}}>Cancelar</Link>
            </div>

            {msg && <p style={{marginTop:8, color:'#ff7a7a'}}>{msg}</p>}
          </form>
        )}
      </div>
    </Layout>
  );
}


