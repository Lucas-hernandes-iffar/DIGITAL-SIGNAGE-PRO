import React, { useState, useEffect } from 'react';
import { groupsAPI, clientsAPI, broadcastAPI } from '../services/api';

const GroupManager = () => {
  const [groups, setGroups] = useState([]);
  const [clients, setClients] = useState([]);
  const [slides, setSlides] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [groupClients, setGroupClients] = useState([]);

  const [newGroup, setNewGroup] = useState({
    name: '',
    description: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [groupsRes, clientsRes] = await Promise.all([
        groupsAPI.getGroups(),
        clientsAPI.getClients()
      ]);
      setGroups(groupsRes.data);
      setClients(clientsRes.data);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const loadGroupClients = async (groupId) => {
    try {
      const response = await groupsAPI.getGroupClients(groupId);
      setGroupClients(response.data);
      setSelectedGroup(groupId);
    } catch (error) {
      console.error('Error loading group clients:', error);
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroup.name.trim()) {
      alert('Nome do grupo é obrigatório');
      return;
    }

    try {
      await groupsAPI.createGroup(newGroup);
      setShowCreateModal(false);
      setNewGroup({ name: '', description: '' });
      loadData();
    } catch (error) {
      console.error('Error creating group:', error);
    }
  };

  const handleUpdateGroup = async () => {
    if (!editingGroup.name.trim()) {
      return;
    }

    try {
      await groupsAPI.updateGroup(editingGroup.id, editingGroup);
      setEditingGroup(null);
      loadData();
    } catch (error) {
      console.error('Error updating group:', error);
    }
  };

  const handleDeleteGroup = async (groupId) => {
    if (confirm('Tem certeza que deseja excluir este grupo?')) {
      try {
        await groupsAPI.deleteGroup(groupId);
        loadData();
      } catch (error) {
        console.error('Error deleting group:', error);
      }
    }
  };

  const handleSendToGroup = async (groupId, slideId) => {
    try {
      await broadcastAPI.sendToGroup(groupId, { slide_id: slideId });
    } catch (error) {
      console.error('Error sending to group:', error);
    }
  };

  const handleUpdateClientGroups = async (clientId, newGroups) => {
    try {
      await clientsAPI.updateClientGroups(clientId, newGroups);
      loadData();
    } catch (error) {
      console.error('Error updating client groups:', error);
    }
  };

  return (
    <div className="content-section active">
      <h2 className="section-title">Gerenciar Grupos</h2>
      
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowCreateModal(true)}
        >
          + Criar Grupo
        </button>
        <button className="btn" onClick={loadData}>
          🔄 Atualizar
        </button>
      </div>

      {/* Create Group Modal */}
      {showCreateModal && (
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
            <h3 style={{ color: 'var(--accent)', marginBottom: '20px' }}>Criar Novo Grupo</h3>
            
            <div className="form-group">
              <label className="form-label">Nome do Grupo</label>
              <input
                type="text"
                className="form-input"
                value={newGroup.name}
                onChange={(e) => setNewGroup({...newGroup, name: e.target.value})}
                placeholder="Ex: Áreas Comuns, Salas de Reunião"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Descrição</label>
              <textarea
                className="form-input form-textarea"
                value={newGroup.description}
                onChange={(e) => setNewGroup({...newGroup, description: e.target.value})}
                placeholder="Descrição do grupo"
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button 
                className="btn" 
                onClick={() => setShowCreateModal(false)}
              >
                Cancelar
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleCreateGroup}
              >
                Criar Grupo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Group Modal */}
      {editingGroup && (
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
            <h3 style={{ color: 'var(--accent)', marginBottom: '20px' }}>Editar Grupo</h3>
            
            <div className="form-group">
              <label className="form-label">Nome do Grupo</label>
              <input
                type="text"
                className="form-input"
                value={editingGroup.name}
                onChange={(e) => setEditingGroup({...editingGroup, name: e.target.value})}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Descrição</label>
              <textarea
                className="form-input form-textarea"
                value={editingGroup.description}
                onChange={(e) => setEditingGroup({...editingGroup, description: e.target.value})}
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button 
                className="btn" 
                onClick={() => setEditingGroup(null)}
              >
                Cancelar
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleUpdateGroup}
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Groups Grid */}
      <div className="groups-grid">
        {groups.map(group => (
          <div key={group.id} className="group-card">
            <div className="card-info">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '10px' }}>
                <div>
                  <h4>{group.name}</h4>
                  <p style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                    {group.client_count} clients
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '5px' }}>
                  <button 
                    className="btn"
                    onClick={() => setEditingGroup(group)}
                  >
                    Editar
                  </button>
                  <button 
                    className="btn btn-danger"
                    onClick={() => handleDeleteGroup(group.id)}
                  >
                    Excluir
                  </button>
                </div>
              </div>

              <p style={{ fontSize: '0.9rem', marginBottom: '15px' }}>{group.description}</p>

              <div className="card-actions">
                <button 
                  className="btn"
                  onClick={() => loadGroupClients(group.id)}
                >
                  Ver Clients
                </button>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleSendToGroup(group.id, 1)}
                >
                  Enviar para Grupo
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Group Clients Modal */}
      {selectedGroup && (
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
            maxWidth: '600px',
            maxHeight: '80vh',
            overflow: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ color: 'var(--accent)' }}>
                Clients do Grupo: {groups.find(g => g.id === selectedGroup)?.name}
              </h3>
              <button 
                className="btn"
                onClick={() => setSelectedGroup(null)}
              >
                Fechar
              </button>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <h4 style={{ marginBottom: '15px' }}>Clients no Grupo ({groupClients.length})</h4>
              {groupClients.length > 0 ? (
                groupClients.map(client => (
                  <div key={client.id} style={{
                    padding: '15px',
                    background: 'var(--bg-dark)',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    marginBottom: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div>
                      <strong>{client.name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                        <span className={`client-status ${client.status}`}></span>
                        {client.status} | 📍 {client.location}
                      </div>
                    </div>
                    <span className="group-tag">No grupo</span>
                  </div>
                ))
              ) : (
                <p style={{ textAlign: 'center', color: 'var(--text-dim)', padding: '20px' }}>
                  Nenhum client neste grupo.
                </p>
              )}
            </div>

            <div>
              <h4 style={{ marginBottom: '15px' }}>Todos os Clients</h4>
              {clients.map(client => {
                const isInGroup = groupClients.some(c => c.id === client.id);
                return (
                  <div key={client.id} style={{
                    padding: '15px',
                    background: 'var(--bg-dark)',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                    marginBottom: '10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}>
                    <div>
                      <strong>{client.name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
                        <span className={`client-status ${client.status}`}></span>
                        {client.status} | 📍 {client.location}
                      </div>
                    </div>
                    <button 
                      className="btn"
                      style={{ 
                        backgroundColor: isInGroup ? '#ff4444' : 'var(--accent)',
                        borderColor: isInGroup ? '#ff4444' : 'var(--accent)'
                      }}
                      onClick={() => {
                        const currentGroups = JSON.parse(client.groups || '[]');
                        let newGroups;
                        if (isInGroup) {
                          newGroups = currentGroups.filter(g => g !== selectedGroup);
                        } else {
                          newGroups = [...currentGroups, selectedGroup];
                        }
                        handleUpdateClientGroups(client.id, newGroups);
                      }}
                    >
                      {isInGroup ? 'Remover' : 'Adicionar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {groups.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
          <p>Nenhum grupo criado ainda.</p>
          <p>Clique em "Criar Grupo" para começar.</p>
        </div>
      )}
    </div>
  );
};

export default GroupManager;