/**
 * FamilyX Admin Panel — Main Application Logic
 */

(function () {
  // DOM references
  const loginScreen = document.getElementById('login-screen');
  const appScreen = document.getElementById('app-screen');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const loginBtn = document.getElementById('login-btn');
  const setupNotice = document.getElementById('setup-notice');
  const adminEmailEl = document.getElementById('admin-email');
  const logoutBtn = document.getElementById('logout-btn');
  const alertBadge = document.getElementById('alert-badge');

  // Tabs
  const navItems = document.querySelectorAll('.nav-item');
  const tabPanels = document.querySelectorAll('.tab-panel');

  // Device list
  const deviceList = document.getElementById('device-list');
  const addDeviceBtn = document.getElementById('add-device-btn');

  // Alert list
  const alertList = document.getElementById('alert-list');
  const alertFilter = document.getElementById('alert-filter');

  // Modals
  const addDeviceModal = document.getElementById('add-device-modal');
  const addDeviceForm = document.getElementById('add-device-form');
  const addDeviceStep1 = document.getElementById('add-device-step1');
  const addDeviceStep2 = document.getElementById('add-device-step2');
  const pairingCodeEl = document.getElementById('pairing-code');
  const pairingDoneBtn = document.getElementById('pairing-done-btn');

  const deleteDeviceModal = document.getElementById('delete-device-modal');
  const deleteDeviceForm = document.getElementById('delete-device-form');
  const deleteDeviceName = document.getElementById('delete-device-name');
  const deleteError = document.getElementById('delete-error');

  const locationModal = document.getElementById('location-modal');
  const locationModalTitle = document.getElementById('location-modal-title');
  const locationDetails = document.getElementById('location-details');

  let deleteTargetId = null;
  let mainMap = null;
  let locationMap = null;
  let mapMarkers = [];
  let isSetupMode = false;
  let alertPollInterval = null;

  // === Init ===
  async function init() {
    if (API.isLoggedIn()) {
      showApp();
    } else {
      showLogin();
    }
    bindEvents();
  }

  // === Login / Setup ===
  async function showLogin() {
    loginScreen.classList.add('active');
    appScreen.classList.remove('active');

    // Check if setup needed
    isSetupMode = await API.checkSetup();

    if (isSetupMode) {
      setupNotice.classList.remove('hidden');
      loginBtn.textContent = 'Create Account';
    } else {
      setupNotice.classList.add('hidden');
      loginBtn.textContent = 'Sign In';
    }
  }

  async function showApp() {
    loginScreen.classList.remove('active');
    appScreen.classList.add('active');
    adminEmailEl.textContent = API.getEmail();

    await loadDevices();
    await loadAlerts();

    // Poll alerts every 15 seconds
    if (alertPollInterval) clearInterval(alertPollInterval);
    alertPollInterval = setInterval(loadAlerts, 15000);
  }

  // === Event Bindings ===
  function bindEvents() {
    // Login form
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      loginError.classList.add('hidden');
      loginBtn.disabled = true;
      loginBtn.innerHTML = '<span class="spinner"></span>';

      try {
        if (isSetupMode) {
          await API.setup(email, password);
        } else {
          await API.login(email, password);
        }
        showApp();
      } catch (err) {
        loginError.textContent = err.message;
        loginError.classList.remove('hidden');
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = isSetupMode ? 'Create Account' : 'Sign In';
      }
    });

    // Logout
    logoutBtn.addEventListener('click', async () => {
      await API.logout();
      if (alertPollInterval) clearInterval(alertPollInterval);
      showLogin();
    });

    // Tab navigation
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        const tab = item.dataset.tab;
        navItems.forEach(n => n.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        item.classList.add('active');
        document.getElementById(`tab-${tab}`).classList.add('active');

        if (tab === 'map') initMainMap();
      });
    });

    // Add device
    addDeviceBtn.addEventListener('click', () => openModal(addDeviceModal));

    addDeviceForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('device-name').value;
      const label = document.getElementById('device-label').value;

      try {
        const data = await API.createDevice(name, label);
        pairingCodeEl.textContent = data.pairing_code;
        
        // Generate QR code
        const qrContainer = document.getElementById('qrcode-container');
        qrContainer.innerHTML = ''; // clear previous
        new QRCode(qrContainer, {
          text: data.pairing_code,
          width: 150,
          height: 150,
          colorDark: "#000000",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.H
        });
        
        addDeviceStep1.classList.add('hidden');
        addDeviceStep2.classList.remove('hidden');
      } catch (err) {
        alert(err.message);
      }
    });

    pairingDoneBtn.addEventListener('click', () => {
      closeModal(addDeviceModal);
      addDeviceStep1.classList.remove('hidden');
      addDeviceStep2.classList.add('hidden');
      addDeviceForm.reset();
      loadDevices();
    });

    // Delete device
    deleteDeviceForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const password = document.getElementById('delete-confirm-password').value;
      deleteError.classList.add('hidden');

      try {
        await API.deleteDevice(deleteTargetId, password);
        closeModal(deleteDeviceModal);
        deleteDeviceForm.reset();
        loadDevices();
      } catch (err) {
        deleteError.textContent = err.message;
        deleteError.classList.remove('hidden');
      }
    });

    // Alert filter
    alertFilter.addEventListener('change', loadAlerts);

    // Modal close handlers
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
      btn.addEventListener('click', () => {
        const modal = btn.closest('.modal');
        closeModal(modal);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', () => {
        const modal = backdrop.closest('.modal');
        closeModal(modal);
      });
    });
  }

  // === Devices ===
  async function loadDevices() {
    try {
      const data = await API.getDevices();
      renderDevices(data.devices);
    } catch (err) {
      deviceList.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">${err.message}</div></div>`;
    }
  }

  function renderDevices(devices) {
    if (devices.length === 0) {
      deviceList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📱</div>
          <div class="empty-state-text">No devices yet</div>
          <p style="color: var(--text-muted); font-size: 13px;">Click "Add Device" to get started</p>
        </div>`;
      return;
    }

    deviceList.innerHTML = devices.map(d => {
      const isPaired = d.paired === 1;
      const isRecent = d.last_seen_at && (Date.now() - new Date(d.last_seen_at + 'Z').getTime()) < 5 * 60 * 1000;
      const statusClass = !isPaired ? 'unpaired' : isRecent ? 'online' : 'offline';
      const statusText = !isPaired ? 'Not Paired' : isRecent ? 'Online' : 'Offline';
      const lastSeen = d.last_seen_at ? timeAgo(new Date(d.last_seen_at + 'Z')) : 'Never';
      const battery = d.last_battery_pct != null ? `${d.last_battery_pct}%` : '—';
      const batteryIcon = d.last_battery_pct != null
        ? (d.last_battery_pct > 50 ? '🔋' : d.last_battery_pct > 20 ? '🪫' : '🔴')
        : '❓';

      return `
        <div class="device-card" data-id="${d.id}">
          <div class="device-card-header">
            <div>
              <div class="device-name">${escapeHtml(d.name)}</div>
              ${d.owner_label ? `<div class="device-label">${escapeHtml(d.owner_label)}</div>` : ''}
            </div>
            <div class="device-status">
              <span class="status-dot ${statusClass}"></span>
              ${statusText}
            </div>
          </div>
          <div class="device-meta">
            <div class="device-meta-item">🕐 ${lastSeen}</div>
            <div class="device-meta-item">${batteryIcon} ${battery}</div>
            <div class="device-meta-item">📱 ${d.platform || 'android'}</div>
          </div>
          <div class="device-actions">
            ${isPaired ? `<button class="btn btn-locate btn-sm" onclick="App.locateDevice(${d.id}, '${escapeHtml(d.name)}')">📍 Locate</button>` : ''}
            <button class="btn btn-ghost btn-sm" onclick="App.confirmDelete(${d.id}, '${escapeHtml(d.name)}')">Remove</button>
          </div>
        </div>`;
    }).join('');
  }

  // === Alerts ===
  async function loadAlerts() {
    try {
      const filter = alertFilter.value;
      let acknowledged;
      if (filter === 'unacknowledged') acknowledged = 'false';
      else if (filter === 'acknowledged') acknowledged = 'true';

      const data = await API.getAlerts(acknowledged);
      renderAlerts(data.alerts);

      // Update badge
      const unackData = await API.getAlerts('false');
      const unackCount = unackData.alerts.length;
      if (unackCount > 0) {
        alertBadge.textContent = unackCount;
        alertBadge.classList.remove('hidden');
      } else {
        alertBadge.classList.add('hidden');
      }
    } catch (err) {
      alertList.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">${err.message}</div></div>`;
    }
  }

  function renderAlerts(alerts) {
    if (alerts.length === 0) {
      alertList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔔</div>
          <div class="empty-state-text">No alerts</div>
        </div>`;
      return;
    }

    alertList.innerHTML = alerts.map(a => {
      const isSos = a.type === 'sos';
      const typeClass = isSos ? 'sos' : 'tamper';
      const icon = isSos ? '🆘' : '⚠️';
      const title = isSos ? 'SOS Alert' : a.type === 'tamper_uninstall_attempt' ? 'Uninstall Attempt' : 'Admin Disable Attempt';
      const ackClass = a.acknowledged ? 'acknowledged' : '';

      return `
        <div class="alert-item ${typeClass} ${ackClass}">
          <div class="alert-icon ${typeClass}">${icon}</div>
          <div class="alert-body">
            <div class="alert-title">${title}</div>
            <div class="alert-device">${escapeHtml(a.device_name || '')} ${a.owner_label ? `(${escapeHtml(a.owner_label)})` : ''}</div>
            ${a.message ? `<div class="alert-message">${escapeHtml(a.message)}</div>` : ''}
            <div class="alert-time">${formatTime(a.created_at)}</div>
          </div>
          <div class="alert-actions">
            ${!a.acknowledged ? `<button class="btn btn-sm btn-ghost" onclick="App.acknowledgeAlert(${a.id})">Ack</button>` : ''}
            ${a.lat ? `<button class="btn btn-sm btn-ghost" onclick="App.showAlertLocation(${a.lat}, ${a.lng}, '${escapeHtml(a.device_name || '')}')">Map</button>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  // === Map ===
  function initMainMap() {
    if (mainMap) {
      mainMap.invalidateSize();
      return;
    }

    mainMap = L.map('map').setView([20, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(mainMap);

    // Load all device locations on map
    loadMapMarkers();
  }

  async function loadMapMarkers() {
    mapMarkers.forEach(m => mainMap.removeLayer(m));
    mapMarkers = [];

    try {
      const data = await API.getDevices();
      for (const device of data.devices) {
        if (!device.paired) continue;
        try {
          const locData = await API.getLocations(device.id, 1);
          if (locData.locations.length > 0) {
            const loc = locData.locations[0];
            const marker = L.marker([loc.lat, loc.lng])
              .bindPopup(`<strong>${escapeHtml(device.name)}</strong><br>${device.owner_label || ''}<br>
                <small>${formatTime(loc.received_at)}</small><br>
                <small>Accuracy: ${loc.accuracy ? loc.accuracy.toFixed(1) + 'm' : 'N/A'}</small>`)
              .addTo(mainMap);
            mapMarkers.push(marker);
          }
        } catch { /* no locations yet */ }
      }

      if (mapMarkers.length > 0) {
        const group = L.featureGroup(mapMarkers);
        mainMap.fitBounds(group.getBounds().pad(0.3));
      }
    } catch (err) {
      console.error('Failed to load map markers:', err);
    }
  }

  // === Location Modal ===
  async function locateDevice(id, name) {
    locationModalTitle.textContent = `Locating ${name}...`;
    locationDetails.innerHTML = '<div class="spinner"></div> Sending location request...';
    openModal(locationModal);

    // Init location map if needed
    setTimeout(() => {
      if (!locationMap) {
        locationMap = L.map('location-map').setView([20, 0], 2);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19
        }).addTo(locationMap);
      }
      locationMap.invalidateSize();
    }, 100);

    try {
      const result = await API.locateDevice(id);
      locationDetails.innerHTML = '<div class="spinner"></div> Waiting for device response...';

      // Poll for location response (device should respond within ~30s)
      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        try {
          const locData = await API.getLocations(id, 1);
          if (locData.locations.length > 0) {
            const loc = locData.locations[0];
            // Check if this location is recent (within last 60 seconds)
            const locTime = new Date(loc.received_at + 'Z').getTime();
            const requestTime = new Date(result.requested_at).getTime();
            if (locTime >= requestTime - 5000) {
              clearInterval(poll);
              showLocationOnMap(loc, name);
            }
          }
        } catch { /* keep polling */ }

        if (attempts >= 30) {
          clearInterval(poll);
          locationDetails.innerHTML = `
            <div class="empty-state">
              <div class="empty-state-icon">📡</div>
              <div class="empty-state-text">Device did not respond</div>
              <p style="color:var(--text-muted);font-size:13px">Device may be offline or unreachable</p>
            </div>`;

          // Show last known location if available
          try {
            const lastLoc = await API.getLocations(id, 1);
            if (lastLoc.locations.length > 0) {
              showLocationOnMap(lastLoc.locations[0], name, true);
            }
          } catch { /* no previous location */ }
        }
      }, 2000);
    } catch (err) {
      locationDetails.innerHTML = `<div class="error-msg">${err.message}</div>`;
    }
  }

  function showLocationOnMap(loc, deviceName, isOld) {
    locationModalTitle.textContent = `${deviceName} — ${isOld ? 'Last Known Location' : 'Current Location'}`;

    locationMap.eachLayer(layer => {
      if (layer instanceof L.Marker || layer instanceof L.Circle) locationMap.removeLayer(layer);
    });

    const marker = L.marker([loc.lat, loc.lng]).addTo(locationMap);
    marker.bindPopup(`<strong>${escapeHtml(deviceName)}</strong>`).openPopup();

    if (loc.accuracy) {
      L.circle([loc.lat, loc.lng], {
        radius: loc.accuracy,
        color: '#6366f1',
        fillColor: '#6366f1',
        fillOpacity: 0.1,
        weight: 1
      }).addTo(locationMap);
    }

    locationMap.setView([loc.lat, loc.lng], 16);

    locationDetails.innerHTML = `
      <div class="location-detail-item">
        <div class="location-detail-label">Latitude</div>
        <div class="location-detail-value">${loc.lat.toFixed(6)}</div>
      </div>
      <div class="location-detail-item">
        <div class="location-detail-label">Longitude</div>
        <div class="location-detail-value">${loc.lng.toFixed(6)}</div>
      </div>
      <div class="location-detail-item">
        <div class="location-detail-label">Accuracy</div>
        <div class="location-detail-value">${loc.accuracy ? loc.accuracy.toFixed(1) + ' m' : 'N/A'}</div>
      </div>
      <div class="location-detail-item">
        <div class="location-detail-label">Received</div>
        <div class="location-detail-value">${formatTime(loc.received_at)}</div>
      </div>`;

    // Also refresh main map if it exists
    if (mainMap) loadMapMarkers();
  }

  function showAlertLocation(lat, lng, deviceName) {
    locationModalTitle.textContent = `${deviceName} — Alert Location`;
    openModal(locationModal);

    setTimeout(() => {
      if (!locationMap) {
        locationMap = L.map('location-map').setView([lat, lng], 16);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19
        }).addTo(locationMap);
      } else {
        locationMap.invalidateSize();
        locationMap.setView([lat, lng], 16);
      }

      locationMap.eachLayer(layer => {
        if (layer instanceof L.Marker) locationMap.removeLayer(layer);
      });

      L.marker([lat, lng]).addTo(locationMap)
        .bindPopup(`<strong>${escapeHtml(deviceName)}</strong><br>Alert location`).openPopup();

      locationDetails.innerHTML = `
        <div class="location-detail-item">
          <div class="location-detail-label">Latitude</div>
          <div class="location-detail-value">${lat.toFixed(6)}</div>
        </div>
        <div class="location-detail-item">
          <div class="location-detail-label">Longitude</div>
          <div class="location-detail-value">${lng.toFixed(6)}</div>
        </div>`;
    }, 100);
  }

  // === Delete ===
  function confirmDelete(id, name) {
    deleteTargetId = id;
    deleteDeviceName.textContent = name;
    deleteError.classList.add('hidden');
    deleteDeviceForm.reset();
    openModal(deleteDeviceModal);
  }

  // === Acknowledge ===
  async function acknowledgeAlert(id) {
    try {
      await API.acknowledgeAlert(id);
      loadAlerts();
    } catch (err) {
      alert(err.message);
    }
  }

  // === Modal helpers ===
  function openModal(modal) { modal.classList.remove('hidden'); }
  function closeModal(modal) { modal.classList.add('hidden'); }

  // === Utility ===
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function timeAgo(date) {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  }

  function formatTime(isoStr) {
    if (!isoStr) return 'N/A';
    const d = new Date(isoStr + (isoStr.endsWith('Z') ? '' : 'Z'));
    return d.toLocaleString();
  }

  // === Public API (for onclick handlers in rendered HTML) ===
  window.App = {
    locateDevice,
    confirmDelete,
    acknowledgeAlert,
    showAlertLocation
  };

  // Boot
  init();
})();
