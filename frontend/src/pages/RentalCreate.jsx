// src/pages/RentalCreate.jsx
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';

export default function RentalCreate() {
  const navigate = useNavigate();

  useEffect(() => {
    // Los alquileres se generan desde Pedidos
    navigate('/pedidos/nuevo', { replace: true });
  }, [navigate]);

  return (
    <Layout>
      <div className="card">
        <h3>Redirigiendo a Nuevo pedido…</h3>
        <p className="muted">Ahora los alquileres se crean cuando generás un pedido.</p>
      </div>
    </Layout>
  );
}
