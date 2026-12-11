const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
const pageHost = window.location.hostname;
const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
const apiUrl = new URL(configuredApiBase || `${window.location.protocol}//${pageHost}:5000`);
// Keep the browser and API on the same loopback hostname. localhost and 127.0.0.1
// are different cookie sites, so mixing them breaks SameSite=Lax Flask sessions.
if (localHosts.has(pageHost) && localHosts.has(apiUrl.hostname)) apiUrl.hostname = pageHost;
const API_BASE_URL = apiUrl.toString().replace(/\/$/, '');

// Share concurrent GETs across dashboards and keep a short-lived response cache
// for lightweight state endpoints. Writes invalidate the cache immediately.
const getCache = new Map();
const inFlightGets = new Map();
const GET_CACHE_MS = 4000;
let cacheEpoch = 0;

async function request(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = method === 'GET' ? path : null;
  if (cacheKey) {
    const cached = getCache.get(cacheKey);
    if (cached && Date.now() - cached.time < GET_CACHE_MS) return cached.value;
    if (inFlightGets.has(cacheKey)) return inFlightGets.get(cacheKey);
  } else {
    cacheEpoch += 1;
    getCache.clear();
    inFlightGets.clear();
  }
  const requestEpoch = cacheEpoch;
  const pending = performRequest(path, options).then((value) => {
    if (cacheKey && requestEpoch === cacheEpoch) getCache.set(cacheKey, { value, time: Date.now() });
    return value;
  }).finally(() => { if (cacheKey && inFlightGets.get(cacheKey) === pending) inFlightGets.delete(cacheKey); });
  if (cacheKey) inFlightGets.set(cacheKey, pending);
  return pending;
}

async function performRequest(path, options = {}) {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        Accept: 'application/json',
        ...(options.headers || {}),
      },
      credentials: 'include',
      ...options,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const error = new Error(data?.error || data?.message || `Request failed with status ${response.status}`);
      error.status = response.status;
      error.data = data;
      error.isRateLimited = response.status === 429 || data?.status === 'rate_limited' || /rate limit/i.test(error.message);
      error.retryAfterSeconds = data?.retry_after_seconds ?? null;
      throw error;
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    if (error instanceof TypeError) {
      throw new Error('Unable to reach the SmartMetro backend. Please confirm Flask is running on port 5000.');
    }
    throw error;
  }
}

export function getSimulationState() {
  return request('/api/simulation/state');
}

export function advanceSimulation() {
  return request('/api/simulation/next', { method: 'POST' });
}
export function previousStation() { return request('/api/simulation/previous', { method: 'POST' }); }
export function setDirection(direction) { return request('/api/simulation/direction', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ direction }) }); }

export function resetSimulation() {
  return request('/api/simulation/reset', { method: 'POST' });
}
export function selectStation(station) { return request('/api/simulation/station', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ station }) }); }

export function login(email, password) {
  return request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
}
export function logout() { return request('/api/auth/logout', { method: 'POST' }); }
export function getMe() { return request('/api/auth/me'); }

// ---------------------------------------------------------------------------
// Real computer-vision data (Raspberry Pi edge node -> Flask)
// ---------------------------------------------------------------------------
export function getHealth() {
  return request('/api/health');
}

export function getVisionState() {
  return request('/api/vision/state');
}

export function getEvaluation() {
  return request('/api/vision/evaluation');
}

export function submitGroundTruth(payload) {
  return request('/api/vision/ground-truth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function clearEvaluation() {
  return request('/api/vision/evaluation', { method: 'DELETE' });
}

export function getVisionEngineStatus() { return request('/api/admin/groq/status'); }
export function testAnalysisService() { return request('/api/admin/groq/test-connection', { method: 'POST' }); }
export function getStoredDemoImages() { return request('/api/admin/groq/stored-images'); }
export function analyzeStoredDemoImage(imageId, coachId = '', force = false) {
  return request(`/api/admin/groq/stored-images/${encodeURIComponent(imageId)}/test`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...(coachId ? { coach_id: coachId } : {}), ...(force ? { force: true } : {}) }),
  });
}
export function getRecentFrames(filters = {}) {
  const query = new URLSearchParams(filters).toString();
  return request(`/api/vision/frames${query ? `?${query}` : ''}`);
}
export function getCameraStatus() { return request('/api/admin/groq/camera/status'); }
export function startCamera(payload) {
  return request('/api/admin/groq/camera/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
}
export function stopCamera() { return request('/api/admin/groq/camera/stop', { method: 'POST' }); }
export function uploadVisionTest(formData) {
  return request('/api/admin/groq/test-vision', { method: 'POST', body: formData });
}
export function uploadVideoSource(formData) {
  return request('/api/admin/groq/video', { method: 'POST', body: formData });
}
export function frameImageUrl(frameId) { return `${API_BASE_URL}/api/vision/frames/${encodeURIComponent(frameId)}/image`; }
export function frameThumbnailUrl(frameId) { return `${API_BASE_URL}/api/vision/frames/${encodeURIComponent(frameId)}/thumbnail`; }
export function storedDemoImageUrl(imageId) { return `${API_BASE_URL}/api/admin/groq/stored-images/${encodeURIComponent(imageId)}/image`; }
export function storedDemoAnnotatedUrl(imageId) { return `${API_BASE_URL}/api/admin/groq/stored-images/${encodeURIComponent(imageId)}/annotated`; }

// Latest annotated snapshot (JPEG) for a coach; `tick` busts the browser cache.
export function visionFrameUrl(coachId, tick) {
  return `${API_BASE_URL}/api/vision/frame?coach_id=${encodeURIComponent(coachId)}&t=${tick}`;
}
