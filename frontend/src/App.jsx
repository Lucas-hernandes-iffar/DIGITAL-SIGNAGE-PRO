import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import AdminDashboard from './components/AdminDashboard';
import ClientDisplay from './components/ClientDisplay';
import { healthAPI } from './services/api';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [backendStatus, setBackendStatus] = useState('checking');

  useEffect(() => {
    checkBackendHealth();
    
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const checkBackendHealth = async () => {
    try {
      await healthAPI.check();
      setBackendStatus('healthy');
    } catch (error) {
      setBackendStatus('unhealthy');
    }
  };

  const handleLogin = (userData) => {
    setUser(userData);
    setBackendStatus('healthy');
  };

  if (loading) {
    return (
      <div className="login-screen">
        <div className="login-container">
          <h1 className="login-title">DIGITAL SIGNAGE PRO</h1>
          <div style={{ textAlign: 'center', color: '#888' }}>
            <p>Carregando...</p>
          </div>
        </div>
      </div>
    );
  }

  if (backendStatus === 'unhealthy') {
    return (
      <div className="login-screen">
        <div className="login-container">
          <h1 className="login-title">DIGITAL SIGNAGE PRO</h1>
          <div style={{ 
            textAlign: 'center', 
            color: '#ffaa00',
            padding: '20px',
            border: '1px solid #ffaa00',
            borderRadius: '4px',
            marginBottom: '20px',
            backgroundColor: 'rgba(255, 170, 0, 0.1)'
          }}>
            <h3>⚠️ Servidor Offline</h3>
            <p>Backend não está respondendo em localhost:5000</p>
            <button 
              onClick={checkBackendHealth}
              style={{
                marginTop: '10px',
                padding: '8px 16px',
                backgroundColor: '#ffaa00',
                color: 'black',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              Tentar Reconectar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  if (user.role === 'admin') {
    return <AdminDashboard />;
  }

  if (user.role === 'client') {
    return <ClientDisplay clientId={user.client_id} />;
  }

  return <div>Erro: Tipo de usuário não reconhecido</div>;
}

export default App;