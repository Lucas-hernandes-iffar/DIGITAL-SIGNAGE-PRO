import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
  }

  connect() {
    try {
      console.log('🔌 Connecting to WebSocket server...');
      
      this.socket = io('http://localhost:5000', {
        transports: ['websocket', 'polling'], // Tenta WebSocket primeiro, depois polling
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 20000
      });
      
      this.socket.on('connect', () => {
        console.log('✅ Connected to WebSocket server');
        this.isConnected = true;
        this.reconnectAttempts = 0;
      });
      
      this.socket.on('disconnect', (reason) => {
        console.log('❌ Disconnected from server:', reason);
        this.isConnected = false;
      });
      
      this.socket.on('connect_error', (error) => {
        this.reconnectAttempts++;
        console.error('❌ WebSocket connection error:', error);
        console.log(`🔄 Reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
        this.isConnected = false;
      });
      
      this.socket.on('reconnect', (attemptNumber) => {
        console.log(`🔁 Reconnected after ${attemptNumber} attempts`);
        this.isConnected = true;
      });
      
      this.socket.on('reconnect_failed', () => {
        console.error('❌ Failed to reconnect after all attempts');
        this.isConnected = false;
      });

      this.socket.on('connection_established', (data) => {
        console.log('✅ Server connection confirmed:', data);
      });
      
      return this.socket;
    } catch (error) {
      console.error('❌ Error creating WebSocket connection:', error);
      return null;
    }
  }

  registerClient(clientId) {
    if (this.socket && this.isConnected) {
      console.log(`📝 Registering client: ${clientId}`);
      this.socket.emit('client_register', { client_id: clientId });
    } else {
      console.warn('⚠️ Cannot register client: WebSocket not connected');
      // Tenta reconectar
      setTimeout(() => {
        if (!this.isConnected) {
          console.log('🔄 Attempting to reconnect...');
          this.connect();
        }
      }, 2000);
    }
  }

  onContentUpdate(callback) {
    if (this.socket) {
      this.socket.on('content_update', (data) => {
        console.log('📥 Received content update:', data);
        callback(data);
      });
    }
  }

  onEmergencyMessage(callback) {
    if (this.socket) {
      this.socket.on('emergency_message', (data) => {
        console.log('🚨 Received emergency message:', data);
        callback(data);
      });
    }
  }

  onRegistrationSuccess(callback) {
    if (this.socket) {
      this.socket.on('registration_success', (data) => {
        console.log('✅ Registration success:', data);
        callback(data);
      });
    }
  }

  onConnectionEstablished(callback) {
    if (this.socket) {
      this.socket.on('connection_established', (data) => {
        console.log('✅ Connection established:', data);
        callback(data);
      });
    }
  }

  getConnectionStatus() {
    return this.isConnected;
  }

  disconnect() {
    if (this.socket) {
      console.log('🔌 Disconnecting WebSocket...');
      this.socket.disconnect();
      this.isConnected = false;
    }
  }
}

export default new SocketService();