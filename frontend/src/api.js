const req = async (method, url, body) => {
  const r = await fetch(`/api${url}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.detail || `Request failed (${r.status})`);
  }
  return r.json();
};

export const api = {
  info: () => req("GET", "/info"),
  plantings: () => req("GET", "/plantings"),
  planting: (id) => req("GET", `/plantings/${id}`),
  plant: (body) => req("POST", "/plantings", body),
  setStatus: (id, status, note) => req("POST", `/plantings/${id}/status`, { status, note }),
  timeline: (lat, lon, start, end) =>
    req("GET", `/timeline?lat=${lat}&lon=${lon}&start=${start}&end=${end}`),
  plantingTimeline: (id, end) => req("GET", `/plantings/${id}/timeline?end=${end}`),
  message: (id) => req("GET", `/plantings/${id}/message`),
};
