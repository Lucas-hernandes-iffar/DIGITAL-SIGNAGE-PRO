import React, { useState } from 'react';
import { clientsAPI, groupsAPI } from '../services/api';

const ClientCreator = ({ onClientCreated, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    description: '',
    groups: []
  });
  const [availableGroups, setAvailableGroups] = useState([]);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    loadGroups();
  }, []);

  const loadGroups = async () => {
    try {
      const response = await groupsAPI.getGroups();
      setAvailableGroups(response.data);
    } catch (error) {
      console.error('Error loading groups:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await clientsAPI.createClient(formData);
      alert('✅ Client criado com sucesso!');
      onClientCreated?.();
    } catch (error) {
      console.error('Error creating client:', error);
      alert('❌ Erro ao criar client');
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
        <h3 style={{ marginBottom: '20px', color: 'var(--accent)' }}>➕ Criar Novo Client</h3>
        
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
              {availableGroups.map(group => (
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
            {availableGroups.length === 0 && (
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
              {loading ? 'Criando...' : 'Criar Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ClientCreator;