import React, { useState, useEffect } from 'react';
import { slidesAPI, clientsAPI, groupsAPI, statsAPI, broadcastAPI } from '../services/api';
import GroupManager from './GroupManager';
import ClientManager from './ClientManager';
import SlideManager from './SlideManager';

const AdminDashboard = () => {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [emergencyForm, setEmergencyForm] = useState({
    title: 'ALERTA IMPORTANTE',
    message: 'Por favor, dirijam-se às saídas de emergência mais próximas.',
    duration: 30
  });

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const response = await statsAPI.getStats();
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEmergency = async (useFormData = false, formData = null) => {
    let title, message, duration;

    if (useFormData && formData) {
      // Usa dados do formulário da seção Emergência
      title = formData.title;
      message = formData.message;
      duration = formData.duration;
    } else {
      // Usa dados do estado (para o botão rápido no Dashboard)
      title = emergencyForm.title;
      message = emergencyForm.message;
      duration = emergencyForm.duration;
    }

    if (!title || !message) {
      alert('Por favor, preencha título e mensagem de emergência.');
      return;
    }

    if (!confirm(`🚨 ATIVAR EMERGÊNCIA?\n\nTítulo: ${title}\nMensagem: ${message}\nDuração: ${duration} segundos\n\nEsta mensagem aparecerá em TODAS as telas.`)) {
      return;
    }

    try {
      await broadcastAPI.emergency({
        title,
        message,
        duration: parseInt(duration)
      });
      alert('✅ Mensagem de emergência enviada para todas as telas!');
    } catch (error) {
      console.error('Error sending emergency:', error);
      alert('❌ Erro ao enviar mensagem de emergência.');
    }
  };

  const handleTestEmergency = async () => {
    const testData = {
      title: 'TESTE DE EMERGÊNCIA',
      message: 'Esta é uma mensagem de teste do sistema de emergência.',
      duration: 10
    };

    if (!confirm(`🧪 TESTAR EMERGÊNCIA?\n\nEsta é apenas uma mensagem de teste.`)) {
      return;
    }

    try {
      await broadcastAPI.emergency(testData);
    } catch (error) {
      console.error('Error testing emergency:', error);
      alert('❌ Erro ao enviar mensagem de teste.');
    }
  };

  const handleEmergencyFormChange = (field, value) => {
    setEmergencyForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (loading) {
    return (
      <div className="app-container">
        <div className="app-header">
          <div className="app-title">DIGITAL SIGNAGE PRO - CARREGANDO...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="app-header">
        <div className="app-title">DIGITAL SIGNAGE PRO - PAINEL DE CONTROLE</div>
        <div className="user-info">
          <span>Administrador</span>
          <button 
            className="logout-btn"
            onClick={() => {
              localStorage.removeItem('access_token');
              localStorage.removeItem('user');
              window.location.reload();
            }}
          >
            Sair
          </button>
        </div>
      </div>

      <div className="main-content">
        <div className="side-nav">
          <div 
            className={`nav-item ${activeSection === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveSection('dashboard')}
          >
            Dashboard
          </div>
          <div 
            className={`nav-item ${activeSection === 'slides' ? 'active' : ''}`}
            onClick={() => setActiveSection('slides')}
          >
            Slides
          </div>
          <div 
            className={`nav-item ${activeSection === 'clients' ? 'active' : ''}`}
            onClick={() => setActiveSection('clients')}
          >
            Clients
          </div>
          <div 
            className={`nav-item ${activeSection === 'groups' ? 'active' : ''}`}
            onClick={() => setActiveSection('groups')}
          >
            Grupos
          </div>
          <div 
            className={`nav-item ${activeSection === 'broadcast' ? 'active' : ''}`}
            onClick={() => setActiveSection('broadcast')}
          >
            Broadcast
          </div>
          <div 
            className={`nav-item ${activeSection === 'emergency' ? 'active' : ''}`}
            onClick={() => setActiveSection('emergency')}
          >
            Emergência
          </div>
        </div>

        <div className="content-area">
          {/* Dashboard */}
          {activeSection === 'dashboard' && (
            <div className="content-section active">
              <h2 className="section-title">Dashboard</h2>
              
              {stats && (
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-number">{stats.total_clients}</div>
                    <div className="stat-label">Total de Clients</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{color: '#00ff88'}}>{stats.online_clients}</div>
                    <div className="stat-label">Clients Online</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number" style={{color: '#ff4444'}}>{stats.offline_clients}</div>
                    <div className="stat-label">Clients Offline</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number">{stats.total_slides}</div>
                    <div className="stat-label">Slides Criados</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-number">{stats.total_groups}</div>
                    <div className="stat-label">Grupos</div>
                  </div>
                </div>
              )}

              <div style={{ marginTop: '30px', padding: '20px', background: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '4px' }}>
                <h3 style={{ color: 'var(--accent)', marginBottom: '15px' }}>Ações Rápidas</h3>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" onClick={() => setActiveSection('slides')}>
                    Criar Novo Slide
                  </button>
                  <button className="btn btn-primary" onClick={() => setActiveSection('groups')}>
                    Gerenciar Grupos
                  </button>
                  <button className="btn" onClick={() => setActiveSection('clients')}>
                    Ver Todos Clients
                  </button>
                  <button 
                    className="btn" 
                    style={{ backgroundColor: '#ff4444', borderColor: '#ff4444' }}
                    onClick={() => handleEmergency(false)}
                  >
                    🚨 Emergência Rápida
                  </button>
                </div>
                <div style={{ marginTop: '10px', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                  <strong>Emergência Rápida:</strong> {emergencyForm.title} - {emergencyForm.message.substring(0, 50)}...
                </div>
              </div>
            </div>
          )}

          {/* Slides */}
          {activeSection === 'slides' && <SlideManager />}

          {/* Clients */}
          {activeSection === 'clients' && <ClientManager />}

          {/* Grupos */}
          {activeSection === 'groups' && <GroupManager />}

          {/* Broadcast */}
          {activeSection === 'broadcast' && (
            <div className="content-section active">
              <h2 className="section-title">Broadcast em Massa</h2>
              <div className="form-group">
                <label className="form-label">Mensagem para todas as telas</label>
                <textarea 
                  className="form-input form-textarea" 
                  placeholder="Digite a mensagem que será exibida em todas as telas simultaneamente..."
                  rows="4"
                ></textarea>
              </div>
              <div className="form-group">
                <label className="form-label">Duração (segundos)</label>
                <input type="number" className="form-input" defaultValue="10" min="5" max="300" />
              </div>
              <button className="btn btn-primary">
                📢 Transmitir para Todas as Telas
              </button>
            </div>
          )}

          {/* Emergência */}
          {activeSection === 'emergency' && (
            <div className="content-section active">
              <h2 className="section-title">Mensagem de Emergência</h2>
              <p style={{ marginBottom: '20px', color: 'var(--text-dim)' }}>
                Envie uma mensagem de emergência que aparecerá em TODAS as telas conectadas, 
                sobrepondo qualquer conteúdo que esteja sendo exibido.
              </p>
              
              <div className="form-group">
                <label className="form-label">Título da Emergência</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ex: ALERTA IMPORTANTE" 
                  value={emergencyForm.title}
                  onChange={(e) => handleEmergencyFormChange('title', e.target.value)}
                />
              </div>
              
              <div className="form-group">
                <label className="form-label">Mensagem de Emergência</label>
                <textarea 
                  className="form-input form-textarea" 
                  placeholder="Digite a mensagem de emergência..."
                  value={emergencyForm.message}
                  onChange={(e) => handleEmergencyFormChange('message', e.target.value)}
                  rows="4"
                ></textarea>
              </div>
              
              <div className="form-group">
                <label className="form-label">Duração (segundos)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={emergencyForm.duration}
                  onChange={(e) => handleEmergencyFormChange('duration', parseInt(e.target.value))}
                  min="10" 
                  max="300" 
                />
              </div>
              
              <div className="form-actions">
                <button 
                  className="btn"
                  onClick={handleTestEmergency}
                >
                  🧪 Testar
                </button>
                <button 
                  className="btn btn-primary" 
                  style={{ backgroundColor: '#ff4444', borderColor: '#ff4444' }}
                  onClick={() => handleEmergency(true, emergencyForm)}
                >
                  🚨 ATIVAR EMERGÊNCIA
                </button>
              </div>

              <div style={{ marginTop: '30px', padding: '15px', background: '#ff4444', color: 'white', borderRadius: '4px' }}>
                <h4 style={{ marginBottom: '10px' }}>⚠️ ATENÇÃO</h4>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>
                  Esta mensagem aparecerá em <strong>TODAS as telas conectadas</strong>, 
                  sobrepondo qualquer conteúdo em exibição. Use apenas em situações de emergência real.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;