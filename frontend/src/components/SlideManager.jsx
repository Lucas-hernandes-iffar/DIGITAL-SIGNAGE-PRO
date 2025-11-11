import React, { useState, useEffect } from 'react';
import { slidesAPI, broadcastAPI } from '../services/api';

const SlideManager = () => {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSlide, setNewSlide] = useState({
    title: '',
    content: '',
    type: 'text',
    media_url: '',
    duration: 10
  });

  useEffect(() => {
    loadSlides();
  }, []);

  const loadSlides = async () => {
    try {
      const response = await slidesAPI.getSlides();
      setSlides(response.data);
    } catch (error) {
      console.error('Error loading slides:', error);
      alert('Erro ao carregar slides');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSlide = async () => {
    if (!newSlide.title.trim()) {
      alert('Título do slide é obrigatório');
      return;
    }

    try {
      await slidesAPI.createSlide(newSlide);
      setShowCreateModal(false);
      setNewSlide({ title: '', content: '', type: 'text', media_url: '', duration: 10 });
      loadSlides();
    } catch (error) {
      console.error('Error creating slide:', error);
    }
  };

  const handleDeleteSlide = async (slideId) => {
    if (confirm('Tem certeza que deseja excluir este slide?')) {
      try {
        await slidesAPI.deleteSlide(slideId);
        loadSlides();
      } catch (error) {
        console.error('Error deleting slide:', error);
      }
    }
  };

  const handleBroadcast = async (slideId) => {
    if (!confirm(`Transmitir o slide "${slides.find(s => s.id === slideId)?.title}" para TODAS as telas?`)) {
      return;
    }
  
    try {
      await broadcastAPI.broadcast({ slide_id: slideId });
    } catch (error) {
      console.error('Error broadcasting:', error);
    }
  };

  if (loading) {
    return (
      <div className="content-section active">
        <h2 className="section-title">Gerenciar Slides</h2>
        <p>Carregando slides...</p>
      </div>
    );
  }

  return (
    <div className="content-section active">
      <h2 className="section-title">Gerenciar Slides</h2>
      
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowCreateModal(true)}
        >
          + Adicionar Slide
        </button>
        <button className="btn" onClick={loadSlides}>
          🔄 Atualizar
        </button>
      </div>

      {/* Create Slide Modal */}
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
            <h3 style={{ color: 'var(--accent)', marginBottom: '20px' }}>Criar Novo Slide</h3>
            
            <div className="form-group">
              <label className="form-label">Título</label>
              <input
                type="text"
                className="form-input"
                value={newSlide.title}
                onChange={(e) => setNewSlide({...newSlide, title: e.target.value})}
                placeholder="Título do slide"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Tipo</label>
              <select
                className="form-select"
                value={newSlide.type}
                onChange={(e) => setNewSlide({...newSlide, type: e.target.value})}
              >
                <option value="text">Texto</option>
                <option value="image">Imagem</option>
                <option value="video">Vídeo</option>
              </select>
            </div>

            {newSlide.type === 'text' && (
              <div className="form-group">
                <label className="form-label">Conteúdo</label>
                <textarea
                  className="form-input form-textarea"
                  value={newSlide.content}
                  onChange={(e) => setNewSlide({...newSlide, content: e.target.value})}
                  placeholder="Conteúdo do slide"
                  rows="4"
                />
              </div>
            )}

            {(newSlide.type === 'image' || newSlide.type === 'video') && (
              <div className="form-group">
                <label className="form-label">URL da Mídia</label>
                <input
                  type="text"
                  className="form-input"
                  value={newSlide.media_url}
                  onChange={(e) => setNewSlide({...newSlide, media_url: e.target.value})}
                  placeholder={`URL da ${newSlide.type === 'image' ? 'imagem' : 'vídeo'}`}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Duração (segundos)</label>
              <input
                type="number"
                className="form-input"
                value={newSlide.duration}
                onChange={(e) => setNewSlide({...newSlide, duration: parseInt(e.target.value)})}
                min="1"
                max="300"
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
                onClick={handleCreateSlide}
              >
                Criar Slide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slides Grid */}
      <div className="slides-grid">
        {slides.map(slide => (
          <div key={slide.id} className="slide-card">
            <div className="slide-preview">
              {slide.type === 'text' ? (
                <div>
                  <h4>{slide.title}</h4>
                  <p>{slide.content}</p>
                </div>
              ) : (
                <div>
                  <strong>{slide.type.toUpperCase()}:</strong><br/>
                  {slide.title}<br/>
                  {slide.media_url && (
                    <small style={{color: '#888'}}>URL: {slide.media_url.substring(0, 30)}...</small>
                  )}
                </div>
              )}
            </div>
            <div className="card-info">
              <h4>{slide.title}</h4>
              <p style={{color: 'var(--text-dim)', fontSize: '0.8rem'}}>
                Tipo: {slide.type} | Duração: {slide.duration}s
              </p>
              <div className="card-actions">
                <button 
                  className="btn btn-danger"
                  onClick={() => handleDeleteSlide(slide.id)}
                >
                  Excluir
                </button>
                <button 
                  className="btn btn-primary"
                  onClick={() => handleBroadcast(slide.id)}
                >
                  Transmitir
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {slides.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
          <p>Nenhum slide criado ainda.</p>
          <p>Clique em "Adicionar Slide" para criar o primeiro.</p>
        </div>
      )}
    </div>
  );
};

export default SlideManager;