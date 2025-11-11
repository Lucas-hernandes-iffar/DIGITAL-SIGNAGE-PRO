import React, { useState, useEffect, useRef } from 'react';
import { slidesAPI, clientsAPI } from '../services/api';
import socketService from '../services/socket';

const ClientDisplay = ({ clientId }) => {
  const [currentSlide, setCurrentSlide] = useState(null);
  const [slideSequence, setSlideSequence] = useState([]);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [emergencyMessage, setEmergencyMessage] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [isPlayingSequence, setIsPlayingSequence] = useState(false);
  const slideTimerRef = useRef(null);
  const heartbeatIntervalRef = useRef(null);

  useEffect(() => {
    const initializeClient = async () => {
      try {
        console.log(`🎬 Initializing client: ${clientId}`);
        
        // Carregar slides disponíveis
        const response = await slidesAPI.getSlides();
        console.log(`📊 Loaded ${response.data.length} slides`);
        
        // Conectar ao WebSocket
        socketService.connect();
        
        // Aguardar conexão antes de registrar
        setTimeout(() => {
          socketService.registerClient(clientId);
        }, 1000);

        // ✅ INICIAR HEARTBEAT - Envia a cada 15 segundos
        startHeartbeat();

        // Configurar listeners
        socketService.onRegistrationSuccess((data) => {
          console.log('✅ Client registered successfully:', data);
          setConnected(true);
        });

        socketService.onContentUpdate(async (data) => {
          console.log('🔄 Content update received:', data);
          setLastUpdate(new Date().toLocaleTimeString());
          
          if (data.command === 'start_sequence' && data.slides) {
            // Iniciar sequência de slides
            await startSlideSequence(data.slides);
          } else if (data.command === 'single_slide' && data.slide_id) {
            // Parar sequência e mostrar slide único
            stopSlideSequence();
            await loadSlide(data.slide_id);
          } else if (data.slide_id) {
            // Comportamento padrão (backward compatibility)
            stopSlideSequence();
            await loadSlide(data.slide_id);
          }
        });

        socketService.onEmergencyMessage((data) => {
          console.log('🚨 Emergency message received:', data);
          setLastUpdate(new Date().toLocaleTimeString());
          setEmergencyMessage({
            title: data.title,
            message: data.message,
            duration: data.duration
          });
          
          // Pausar sequência durante emergência
          if (isPlayingSequence) {
            clearTimeout(slideTimerRef.current);
          }
          
          // Auto-remover mensagem de emergência e retomar sequência
          setTimeout(() => {
            setEmergencyMessage(null);
            if (isPlayingSequence && slideSequence.length > 0) {
              startSlideSequence(slideSequence);
            }
          }, data.duration * 1000);
        });

      } catch (error) {
        console.error('❌ Error initializing client:', error);
      }
    };

    initializeClient();

    return () => {
      console.log('🧹 Cleaning up client...');
      stopSlideSequence();
      stopHeartbeat(); // ✅ PARA O HEARTBEAT
      socketService.disconnect();
    };
  }, [clientId]);

  // ✅ NOVA FUNÇÃO: Iniciar heartbeat
  const startHeartbeat = () => {
    const sendHeartbeat = async () => {
      try {
        await clientsAPI.sendHeartbeat(clientId);
        console.log('💓 Heartbeat sent');
      } catch (error) {
        console.error('❌ Error sending heartbeat:', error);
      }
    };

    // Envia imediatamente o primeiro heartbeat
    sendHeartbeat();
    
    // Configura intervalo para enviar a cada 15 segundos
    heartbeatIntervalRef.current = setInterval(sendHeartbeat, 15000);
  };

  // ✅ NOVA FUNÇÃO: Parar heartbeat
  const stopHeartbeat = () => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      console.log('💔 Heartbeat stopped');
    }
  };

  // ... (mantenha as outras funções: startSlideSequence, scheduleNextSlide, etc.)
  const startSlideSequence = async (slides) => {
    console.log('🎬 Starting slide sequence:', slides);
    setSlideSequence(slides);
    setIsPlayingSequence(true);
    setCurrentSlideIndex(0);
    
    if (slides.length > 0) {
      await loadSlide(slides[0].id);
      scheduleNextSlide(slides, 0);
    }
  };

  const scheduleNextSlide = (slides, currentIndex) => {
    const currentSlide = slides[currentIndex];
    const duration = (currentSlide.duration || 10) * 1000;
    
    clearTimeout(slideTimerRef.current);
    slideTimerRef.current = setTimeout(() => {
      const nextIndex = (currentIndex + 1) % slides.length;
      setCurrentSlideIndex(nextIndex);
      loadSlide(slides[nextIndex].id);
      scheduleNextSlide(slides, nextIndex);
    }, duration);
  };

  const stopSlideSequence = () => {
    console.log('⏹️ Stopping slide sequence');
    setIsPlayingSequence(false);
    setSlideSequence([]);
    clearTimeout(slideTimerRef.current);
  };

  const loadSlide = async (slideId) => {
    console.log(`🔄 Loading slide: ${slideId}`);
    
    try {
      const response = await slidesAPI.getSlide(slideId);
      console.log(`✅ Slide loaded:`, response.data.title);
      setCurrentSlide(response.data);
    } catch (error) {
      console.error(`❌ Error loading slide ${slideId}:`, error);
    }
  };

  // ... (mantenha o renderSlide e o return)
  const renderSlide = () => {
    if (emergencyMessage) {
      return (
        <div className="emergency-overlay active">
          <h1 className="emergency-title">{emergencyMessage.title}</h1>
          <div className="emergency-message">{emergencyMessage.message}</div>
          <div style={{ marginTop: '20px', color: 'white', fontSize: '1rem' }}>
            ⏰ Esta mensagem desaparecerá automaticamente
          </div>
        </div>
      );
    }

    if (!currentSlide) {
      return (
        <div className="slide active">
          <h2 className="slide-title">DIGITAL SIGNAGE</h2>
          <div className="slide-content">
            <p>Client: <strong>{clientId}</strong></p>
            <p>Status: {connected ? '✅ Conectado' : '🔄 Conectando...'}</p>
            <p>Aguardando conteúdo...</p>
            {lastUpdate && <p>Última atualização: {lastUpdate}</p>}
          </div>
        </div>
      );
    }

    return (
      <div className="slide active">
        {currentSlide.type === 'text' ? (
          <>
            <h2 className="slide-title">{currentSlide.title}</h2>
            <div className="slide-content">{currentSlide.content}</div>
            <div style={{ marginTop: '20px', color: '#888', fontSize: '0.8rem' }}>
              Slide {currentSlideIndex + 1} de {slideSequence.length} | 
              ID: {currentSlide.id} | 
              {isPlayingSequence ? ' 🎬 Sequência' : ' 📍 Único'} |
              Atualizado: {lastUpdate}
            </div>
          </>
        ) : currentSlide.type === 'image' ? (
          <>
            <img 
              src={currentSlide.media_url} 
              alt={currentSlide.title}
              className="slide-image"
            />
            <div style={{ marginTop: '10px', color: '#888' }}>
              {currentSlide.title}
            </div>
          </>
        ) : (
          <>
            <video 
              autoPlay 
              muted 
              loop 
              className="slide-image"
            >
              <source src={currentSlide.media_url} type="video/mp4" />
              Seu navegador não suporta o elemento de vídeo.
            </video>
            <div style={{ marginTop: '10px', color: '#888' }}>
              {currentSlide.title}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="client-screen">
      <div className="client-display">
        {renderSlide()}
      </div>
      <div className="client-status-bar">
        <div>{new Date().toLocaleTimeString()}</div>
        <div>Client: {clientId}</div>
        <div>
          {connected ? '✅ Conectado' : '❌ Desconectado'}
          {isPlayingSequence && ` | 🎬 Sequência (${currentSlideIndex + 1}/${slideSequence.length})`}
          {lastUpdate && ` | 📍 ${lastUpdate}`}
        </div>
      </div>
    </div>
  );
};

export default ClientDisplay;