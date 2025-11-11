import React, { useState } from 'react';
import { authAPI } from '../services/api';

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [clientId, setClientId] = useState('');
  const [isClientLogin, setIsClientLogin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const credentials = isClientLogin 
        ? { client_id: clientId }
        : { username, password };

      const response = await authAPI.login(credentials);
      
      localStorage.setItem('access_token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      
      onLogin(response.data.user);
    } catch (err) {
      setError('Credenciais inválidas. Use admin/admin para admin ou client-001 para client.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-container">
        <h1 className="login-title">DIGITAL SIGNAGE PRO</h1>
        
        <div className="login-role-selector">
          <div 
            className={`login-role ${!isClientLogin ? 'active' : ''}`}
            onClick={() => setIsClientLogin(false)}
          >
            Administrador
          </div>
          <div 
            className={`login-role ${isClientLogin ? 'active' : ''}`}
            onClick={() => setIsClientLogin(true)}
          >
            Client
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {!isClientLogin ? (
            <>
              <input
                type="text"
                className="login-input"
                placeholder="Usuário"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                disabled={loading}
              />
              <input
                type="password"
                className="login-input"
                placeholder="Senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </>
          ) : (
            <input
              type="text"
              className="login-input"
              placeholder="ID do Client (ex: client-001)"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              required
              disabled={loading}
            />
          )}

          {error && <div className="error-message">{error}</div>}

          <button 
            type="submit" 
            className="login-btn"
            disabled={loading}
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <div style={{ marginTop: '20px', fontSize: '0.8rem', color: '#888', textAlign: 'center' }}>
          <p><strong>Dicas:</strong></p>
          <p>Admin: usuário "admin", senha "admin"</p>
          <p>Clients: "client-001", "client-002", "client-003", etc.</p>
        </div>
      </div>
    </div>
  );
};

export default Login;