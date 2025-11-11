import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  // REMOVA withCredentials: true
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user');
      window.location.reload();
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
};

export const slidesAPI = {
  getSlides: () => api.get('/slides'),
  getSlide: (slideId) => api.get(`/slides/${slideId}`), 
  createSlide: (slideData) => api.post('/slides', slideData),
  deleteSlide: (slideId) => api.delete(`/slides/${slideId}`),
};

export const clientsAPI = {
  getClients: () => api.get('/clients'),
  getClient: (clientId) => api.get(`/clients/${clientId}`), 
  createClient: (clientData) => api.post('/clients', clientData), 
  updateClient: (clientId, clientData) => api.put(`/clients/${clientId}`, clientData), 
  deleteClient: (clientId) => api.delete(`/clients/${clientId}`), 
  getClientSlides: (clientId) => api.get(`/clients/${clientId}/slides`),
  assignSlideToClient: (clientId, slideId) => api.post(`/clients/${clientId}/slides`, { slide_id: slideId }),
  removeSlideFromClient: (clientId, slideId) => api.delete(`/clients/${clientId}/slides/${slideId}`),
  updateClientGroups: (clientId, groups) => api.put(`/clients/${clientId}/groups`, { groups }),
  sendHeartbeat: (clientId) => api.post(`/client-heartbeat/${clientId}`),
};

export const groupsAPI = {
  getGroups: () => api.get('/groups'),
  createGroup: (groupData) => api.post('/groups', groupData),
  updateGroup: (groupId, groupData) => api.put(`/groups/${groupId}`, groupData),
  deleteGroup: (groupId) => api.delete(`/groups/${groupId}`),
  getGroupClients: (groupId) => api.get(`/groups/${groupId}/clients`),
};

export const broadcastAPI = {
  broadcast: (data) => api.post('/broadcast', data),
  sendToClient: (clientId, data) => api.post(`/send-to-client/${clientId}`, data),
  sendToGroup: (groupId, data) => api.post(`/send-to-group/${groupId}`, data),
  emergency: (data) => api.post('/emergency', data),
};

export const statsAPI = {
  getStats: () => api.get('/stats'),
};

export const healthAPI = {
  check: () => api.get('/health'),
};

export default api;