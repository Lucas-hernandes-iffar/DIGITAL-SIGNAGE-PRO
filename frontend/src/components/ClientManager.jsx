import React, { useState, useEffect } from 'react';
import { clientsAPI, slidesAPI, groupsAPI, broadcastAPI } from '../services/api';
import ClientCreator from './ClientCreator';

const ClientManager = () => {
  const [clients, setClients] = useState([]);
  const [slides, setSlides] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientSlides, setClientSlides] = useState([]);
  const [showClientCreator, setShowClientCreator] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  useEffect(() => {
    loadData();
    
    const interval = setInterval(() => {
      loadData();
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [clientsRes, slidesRes, groupsRes] = await Promise.all([
        clientsAPI.getClients(),
        slidesAPI.getSlides(),
        groupsAPI.getGroups()
      ]);
      setClients(clientsRes.data);
      setSlides(slidesRes.data);
      setGroups(groupsRes.data);
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const loadClientSlides = async (clientId) => {
    try {
      const response = await clientsAPI.getClientSlides(clientId);
      setClientSlides(response.data);
      setSelectedClient(clientId);
    } catch (error) {
      console.error('Error loading client slides:', error);
    }
  };

  const handleAssignSlide = async (clientId, slideId) => {
    try {
      await clientsAPI.assignSlideToClient(clientId, slideId);
      await loadClientSlides(clientId);
      alert('Slide atribuído ao client com sucesso!');
    } catch (error) {
      console.error('Error assigning slide:', error);
      alert('Erro ao atribuir slide');
    }
  };

  const handleRemoveSlide = async (clientId, slideId) => {
    try {
      await clientsAPI.removeSlideFromClient(clientId, slideId);
      await loadClientSlides(clientId);
      alert('Slide removido do client com sucesso!');
    } catch (error) {
      console.error('Error removing slide:', error);
      alert('Erro ao remover slide');
    }
  };

  const handleSendSequence = async (clientId) => {
    const clientName = clients.find(c => c.id === clientId)?.name;
    console.log(clientId);
    if (!clientSlides.length) {
      alert('❌ Este client não tem slides atribuídos para reproduzir em sequência.');
      return;
    }

    if (!confirm(`Iniciar sequência de ${clientSlides.length} slides no client "${clientName}"?`)) {
      return;
    }

    try {
      await broadcastAPI.sendToClient(clientId, { 
        command: 'start_sequence',
        slides: clientSlides.map(slide => ({
          id: slide.id,
          duration: slide.duration || 10
        }))
      });
      alert(`🎬 Sequência iniciada no client "${clientName}"!\n\n${clientSlides.length} slides serão reproduzidos em loop.`);
    } catch (error) {
      console.error('Error sending sequence:', error);
      alert('❌ Erro ao iniciar sequência. Verifique o console para detalhes.');
    }
  };

  const handleSendSlide = async (clientId, slideId) => {
    const clientName = clients.find(c => c.id === clientId)?.name;
    const slideTitle = slides.find(s => s.id === slideId)?.title;
    
    if (!confirm(`Enviar o slide "${slideTitle}" para o client "${clientName}"?`)) {
      return;
    }

    try {
      await broadcastAPI.sendToClient(clientId, { 
        slide_id: slideId,
        command: 'single_slide'
      });
      alert(`✅ Slide enviado para o client "${clientName}"!`);
    } catch (error) {
      console.error('Error sending to client:', error);
      alert('❌ Erro ao enviar slide.');
    }
  };

  const handleReorderSlide = async (clientId, fromIndex, toIndex) => {
    const newSlides = [...clientSlides];
    const [movedSlide] = newSlides.splice(fromIndex, 1);
    newSlides.splice(toIndex, 0, movedSlide);
    
    setClientSlides(newSlides);
    
    console.log('Nova ordem:', newSlides.map(s => s.id));
  };

  const handleCreateClient = () => {
    setShowClientCreator(true);
  };

  const handleClientCreated = () => {
    setShowClientCreator(false);
    loadData();
  };

  const handleEditClient = (client) => {
    setEditingClient(client);
  };

  const handleUpdateClient = async (clientId, updatedData) => {
    try {
      await clientsAPI.updateClient(clientId, updatedData);
      loadData();
      setEditingClient(null);
      alert('Client atualizado com sucesso!');
    } catch (error) {
      console.error('Error updating client:', error);
      alert('Erro ao atualizar client');
    }
  };

  const handleDeleteClient = async (clientId) => {
    const client = clients.find(c => c.id === clientId);
    if (!confirm(`Tem certeza que deseja excluir o client "${client.name}"?`)) {
      return;
    }

    try {
      await clientsAPI.deleteClient(clientId);
      loadData();
      alert('Client excluído com sucesso!');
    } catch (error) {
      console.error('Error deleting client:', error);
      alert('Erro ao excluir client');
    }
  };

  const getClientStats = () => {
    const online = clients.filter(c => c.status === 'online').length;
    const offline = clients.filter(c => c.status === 'offline').length;
    return { online, offline };
  };

  const stats = getClientStats();

  return (
    <div className="content-section active">
      <h2 className="section-title">Gerenciar Clients</h2>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn" onClick={loadData}>
            🔄 Atualizar
          </button>
          <button className="btn btn-primary" onClick={handleCreateClient}>
            ➕ Novo Client
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '15px', fontSize: '0.9rem', color: 'var(--text-dim)' }}>
          <div>
            <span style={{ color: '#00ff88' }}>●</span> Online: <strong>{stats.online}</strong>
          </div>
          <div>
            <span style={{ color: '#ff4444' }}>●</span> Offline: <strong>{stats.offline}</strong>
          </div>
          <div>
            📍 Atualizado: {lastUpdate}
          </div>
        </div>
      </div>

      {/* Lista de Clients */}
      <div className="clients-list">
        {clients.map(client => (
          <div key={client.id} className="client-card">
            <div className="card-info">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '10px' }}>
                <div>
                  <h4>{client.name}</h4>
                  <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                    <span 
                      className={`client-status ${client.status}`}
                      style={{
                        backgroundColor: client.status === 'online' ? '#00ff88' : '#ff4444'
                      }}
                    ></span>
                    {client.status === 'online' ? 'Online' : 'Offline'}
                    {client.last_seen && (
                      <span style={{ marginLeft: '10px' }}>
                        📍 {new Date(client.last_seen).toLocaleTimeString()}
                      </span>
                    )}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>ID: {client.id}</div>
                  <div style={{ fontSize: '0.8rem' }}>📍 {client.location}</div>
                </div>
              </div>

              <p style={{ fontSize: '0.9rem', marginBottom: '10px' }}>{client.description}</p>

              <div style={{ marginBottom: '10px' }}>
                {client.groups && client.groups.map((group, index) => (
                  <span key={index} className="group-tag">{group}</span>
                ))}
              </div>

              <div className="card-actions">
                <button 
                  className="btn"
                  onClick={() => loadClientSlides(client.id)}
                >
                  Gerenciar Slides
                </button>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleSendSequence(client.id)}
                  disabled={client.status === 'offline'}
                >
                  🎬 Iniciar Sequência
                </button>
                <button 
                  className="btn"
                  onClick={() => handleEditClient(client)}
                >
                  ✏️ Editar
                </button>
                <button 
                  className="btn btn-danger"
                  onClick={() => handleDeleteClient(client.id)}
                >
                  🗑️ Excluir
                </button>
              </div>
            </div>
          </div>
        ))}

        {clients.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
            <h3>Nenhum client cadastrado</h3>
            <p>Crie seu primeiro client para começar</p>
            <button className="btn btn-primary" onClick={handleCreateClient}>
              ➕ Criar Primeiro Client
            </button>
          </div>
        )}
      </div>

      {/* Modal de Criação de Client */}
      {showClientCreator && (
        <ClientCreator
          onClientCreated={handleClientCreated}
          onCancel={() => setShowClientCreator(false)}
        />
      )}

      {/* Modal de Edição de Client */}
      {editingClient && (
        <ClientEditor
          client={editingClient}
          groups={groups}
          onUpdate={handleUpdateClient}
          onCancel={() => setEditingClient(null)}
        />
      )}

      {/* Modal de Slides */}
      {selectedClient && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'var(--bg-panel)',
            padding: '30px',
            border: '1px solid var(--border)',
            borderRadius: '4px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '80vh',
            overflow: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ color: 'var(--accent)' }}>
                🎬 Sequência do Client: {clients.find(c => c.id === selectedClient)?.name}
                <span style={{ fontSize: '0.8rem', color: clients.find(c => c.id === selectedClient)?.status === 'online' ? '#00ff88' : '#ff4444', marginLeft: '10px' }}>
                  ({clients.find(c => c.id === selectedClient)?.status === 'online' ? '🟢 Online' : '🔴 Offline'})
                </span>
              </h3>
              <button 
                className="btn"
                onClick={() => setSelectedClient(null)}
              >
                Fechar
              </button>
            </div>

            {/* Assign New Slide */}
            <div style={{ marginBottom: '20px', padding: '15px', background: 'var(--bg-dark)', borderRadius: '4px' }}>
              <h4 style={{ marginBottom: '10px' }}>Adicionar Slide à Sequência</h4>
              <select 
                className="form-select"
                style={{ marginBottom: '10px' }}
                defaultValue=""
              >
                <option value="">Selecionar slide...</option>
                {slides.map(slide => (
                  <option key={slide.id} value={slide.id}>
                    {slide.title} ({slide.duration}s)
                  </option>
                ))}
              </select>
              <button 
                className="btn btn-primary"
                onClick={() => {
                  const select = document.querySelector('.form-select');
                  const slideId = parseInt(select.value);
                  if (slideId) {
                    handleAssignSlide(selectedClient, slideId);
                    select.value = '';
                  }
                }}
              >
                Adicionar à Sequência
              </button>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <h4>Sequência de Slides ({clientSlides.length} slides)</h4>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleSendSequence(selectedClient)}
                  disabled={!clientSlides.length || clients.find(c => c.id === selectedClient)?.status === 'offline'}
                >
                  🎬 Iniciar Esta Sequência
                </button>
              </div>
              
              {clientSlides.length > 0 ? (
                <div style={{ marginBottom: '20px' }}>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-dim)', marginBottom: '10px' }}>
                    ⏰ Duração total: {clientSlides.reduce((total, slide) => total + (slide.duration || 10), 0)} segundos
                  </p>
                  
                  {clientSlides.map((slide, index) => (
                    <div key={slide.id} style={{
                      padding: '15px',
                      background: 'var(--bg-dark)',
                      border: '1px solid var(--border)',
                      borderRadius: '4px',
                      marginBottom: '10px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div style={{
                          background: 'var(--accent)',
                          color: 'white',
                          width: '30px',
                          height: '30px',
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.8rem',
                          fontWeight: 'bold'
                        }}>
                          {index + 1}
                        </div>
                        <div>
                          <strong>{slide.title}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                            Duração: {slide.duration || 10}s | Tipo: {slide.type}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button 
                          className="btn btn-primary"
                          onClick={() => handleSendSlide(selectedClient, slide.id)}
                          disabled={clients.find(c => c.id === selectedClient)?.status === 'offline'}
                        >
                          Enviar
                        </button>
                        {index > 0 && (
                          <button 
                            className="btn"
                            onClick={() => handleReorderSlide(selectedClient, index, index - 1)}
                            title="Mover para cima"
                          >
                            ↑
                          </button>
                        )}
                        {index < clientSlides.length - 1 && (
                          <button 
                            className="btn"
                            onClick={() => handleReorderSlide(selectedClient, index, index + 1)}
                            title="Mover para baixo"
                          >
                            ↓
                          </button>
                        )}
                        <button 
                          className="btn btn-danger"
                          onClick={() => handleRemoveSlide(selectedClient, slide.id)}
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '20px' }}>
                  Nenhum slide na sequência. Adicione slides para criar uma playlist.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};



const ClientEditor = ({ client, groups, onUpdate, onCancel }) => {
  const [formData, setFormData] = useState({
    name: client.name,
    location: client.location || '',
    description: client.description || '',
    groups: client.groups || []
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await onUpdate(client.id, formData);
    } catch (error) {
      console.error('Error updating client:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGroupToggle = (groupId) => {
    setFormData(prev => ({
      ...prev,
      groups: prev.groups.includes(groupId)
        ? prev.groups.filter(id => id !== groupId)
        : [...prev.groups, groupId]
    }));
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'var(--bg-panel)',
        padding: '30px',
        border: '1px solid var(--border)',
        borderRadius: '4px',
        width: '90%',
        maxWidth: '500px'
      }}>
        <h3 style={{ marginBottom: '20px', color: 'var(--accent)' }}>✏️ Editar Client</h3>
        
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
              Nome do Client *
            </label>
            <input
              type="text"
              required
              className="form-input"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Ex: Recepção Principal, Sala de Reuniões A..."
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
              Localização
            </label>
            <input
              type="text"
              className="form-input"
              value={formData.location}
              onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
              placeholder="Ex: Térreo, 1º Andar, Área Externa..."
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
              Descrição
            </label>
            <textarea
              className="form-input"
              rows="3"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Descrição do propósito deste client..."
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold' }}>
              Grupos
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {groups.map(group => (
                <label key={group.id} style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={formData.groups.includes(group.id)}
                    onChange={() => handleGroupToggle(group.id)}
                    style={{ marginRight: '5px' }}
                  />
                  <span className="group-tag">{group.name}</span>
                </label>
              ))}
            </div>
            {groups.length === 0 && (
              <p style={{ color: 'var(--text-dim)', fontSize: '0.9rem' }}>
                Nenhum grupo disponível. Crie grupos primeiro.
              </p>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button 
              type="button" 
              className="btn"
              onClick={onCancel}
              disabled={loading}
            >
              Cancelar
            </button>
            <button 
              type="submit" 
              className="btn btn-primary"
              disabled={loading || !formData.name.trim()}
            >
              {loading ? 'Atualizando...' : 'Atualizar Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClientManager;