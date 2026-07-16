/**
 * FamilyX API client.
 * Handles auth token storage and all API calls.
 */

const API = (() => {
  const BASE = '/api';
  let token = localStorage.getItem('familyx_token');
  let userEmail = localStorage.getItem('familyx_email');

  function setAuth(newToken, email) {
    token = newToken;
    userEmail = email;
    if (newToken) {
      localStorage.setItem('familyx_token', newToken);
      localStorage.setItem('familyx_email', email);
    } else {
      localStorage.removeItem('familyx_token');
      localStorage.removeItem('familyx_email');
    }
  }

  function getEmail() { return userEmail; }
  function isLoggedIn() { return !!token; }

  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    if (response.status === 401 && path !== '/auth/login' && path !== '/auth/setup') {
      // Token expired or invalid — force logout
      setAuth(null, null);
      window.location.reload();
      throw new Error('Session expired');
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `Request failed: ${response.status}`);
    }
    return data;
  }

  // Check if setup is needed (no admin account yet)
  async function checkSetup() {
    try {
      const data = await request('GET', '/auth/check-setup');
      return data.setupRequired;
    } catch (err) {
      return false;
    }
  }

  return {
    setAuth,
    getEmail,
    isLoggedIn,
    checkSetup,

    // Auth
    async setup(email, password) {
      const data = await request('POST', '/auth/setup', { email, password });
      setAuth(data.token, data.user.email);
      return data;
    },
    async login(email, password) {
      const data = await request('POST', '/auth/login', { email, password });
      setAuth(data.token, data.user.email);
      return data;
    },
    async logout() {
      await request('POST', '/auth/logout');
      setAuth(null, null);
    },

    // Devices
    getDevices: () => request('GET', '/devices'),
    createDevice: (name, ownerLabel) => request('POST', '/devices', { name, owner_label: ownerLabel }),
    deleteDevice: (id, password) => request('DELETE', `/devices/${id}`, { password }),
    locateDevice: (id) => request('POST', `/devices/${id}/locate`),
    getLocations: (id, limit) => request('GET', `/devices/${id}/locations?limit=${limit || 10}`),

    // Alerts
    getAlerts: (acknowledged, limit) => {
      let query = `?limit=${limit || 50}`;
      if (acknowledged !== undefined) query += `&acknowledged=${acknowledged}`;
      return request('GET', `/alerts${query}`);
    },
    acknowledgeAlert: (id) => request('POST', `/alerts/${id}/acknowledge`),

    // Health
    health: () => request('GET', '/health'),
  };
})();
