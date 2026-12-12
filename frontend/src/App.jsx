import { useEffect, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMapEvents } from "react-leaflet";
import { api } from "./api.js";

const STATUS_COLOR = { alive: "#34d399", dead: "#fb7185", cloned: "#fbbf24", unknown: "#9b9bb8" };
const FIRST = 1982;                       // earliest satellite record used
const NOW = new Date().getFullYear();    // future years can't be observed yet

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Bars({ series, onHover, plantedYear }) {
  return (
    <div className="bars">
      {series.map((s) => (
        <div
          key={s.year}
          className={`bar ${s.ndvi == null ? "nodata" : ""} ${plantedYear && s.year < plantedYear ? "pre" : ""} ${plantedYear && s.year === plantedYear ? "planted" : ""}`}
          style={{ height: `${Math.max(4, (s.ndvi ?? 0) * 100)}%`, background: greenOf(s.ndvi) }}
          title={`${s.year}: ${s.ndvi == null ? "no data" : (s.ndvi * 100).toFixed(1) + "% green"}`}
          onMouseEnter={() => onHover(s)}
        />
      ))}
    </div>
  );
}

function greenOf(v) {
  if (v == null) return "rgba(255,255,255,0.12)";
  const t = Math.max(0, Math.min(1, v));
  return `hsl(${90 + t * 40}, 70%, ${35 + t * 20}%)`;
}

export default function App() {
  const [plantings, setPlantings] = useState([]);
  const [info, setInfo] = useState({ greenness_source: "…" });
  const [pick, setPick] = useState(null);
  const [form, setForm] = useState({ species: "", planter_name: "", contact: "", planted_year: "" });
  const [series, setSeries] = useState([]);
  const [hover, setHover] = useState(null);
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState(null);
  const [range, setRange] = useState([FIRST, NOW]);
  const [toast, setToast] = useState("");
  const [loadingTl, setLoadingTl] = useState(false);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2800); };

  const load = async () => {
    try {
      const [p, i] = await Promise.all([api.plantings(), api.info()]);
      setPlantings(p.plantings);
      setInfo(i);
    } catch (e) { flash(e.message); }
  };
  useEffect(() => { load(); }, []);

  const loadTimeline = async (lat, lon) => {
    setLoadingTl(true);
    try {
      const t = await api.timeline(lat, lon, range[0], range[1]);
      setSeries(t.series);
    } catch (e) { flash(e.message); }
    setLoadingTl(false);
  };

  const onMapClick = (lat, lon) => {
    setPick({ lat, lon });
    setSelected(null);
    setMessage("");
    loadTimeline(lat, lon);
  };

  const openPlanting = async (p) => {
    setSelected(p);
    setPick({ lat: p.lat, lon: p.lon });
    setMessage("");
    try {
      const [t, m] = await Promise.all([api.plantingTimeline(p.id, range[1]), api.message(p.id)]);
      setSeries(t.series);
      setMessage(m.message);
    } catch (e) { flash(e.message); }
  };

  const submit = async () => {
    if (!pick) return flash("Click the map to choose a location first");
    if (!form.species.trim()) return flash("Tell us what you planted");
    try {
      const res = await api.plant({
        species: form.species.trim(),
        lat: pick.lat,
        lon: pick.lon,
        planted_year: form.planted_year ? Number(form.planted_year) : undefined,
        planter_name: form.planter_name || undefined,
        contact: form.contact || undefined,
      });
      setForm({ species: "", planter_name: "", contact: "", planted_year: "" });
      flash("Planting recorded");
      await load();
      const fresh = await api.planting(res.id);
      openPlanting(fresh);
    } catch (e) { flash(e.message); }
  };

  const setStatus = async (status) => {
    if (!selected) return;
    try {
      await api.setStatus(selected.id, status);
      flash(`Marked ${status}`);
      await load();
      openPlanting({ ...selected, status });
    } catch (e) { flash(e.message); }
  };

  const shown = series.filter((s) => s.year >= range[0] && s.year <= range[1]);
  const latest = [...shown].reverse().find((s) => s.ndvi != null);
  const earliest = shown.find((s) => s.ndvi != null);

  return (
    <div className="shell">
      <aside className="panel">
        <div className="brand">
          <div className="logo">P</div>
          <div>
            <h1>PlantFree</h1>
            <p>Track what you plant. See the green come back.</p>
          </div>
        </div>
        <div className="pill">Greenness source: <b>{info.greenness_source}</b></div>

        {!pick && <div className="hint">Click anywhere on the map to pick a spot.</div>}

        {pick && !selected && (
          <div className="card">
            <div className="label">Record a planting</div>
            <div className="coords">{pick.lat.toFixed(4)}, {pick.lon.toFixed(4)}</div>
            <input className="field" placeholder="Species, e.g. Neem" value={form.species}
              onChange={(e) => setForm({ ...form, species: e.target.value })} />
            <input className="field" placeholder="Your name" value={form.planter_name}
              onChange={(e) => setForm({ ...form, planter_name: e.target.value })} />
            <input className="field" placeholder="Contact (optional)" value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })} />
            <input className="field" type="number" placeholder={`Year planted (default ${new Date().getFullYear()})`}
              value={form.planted_year} onChange={(e) => setForm({ ...form, planted_year: e.target.value })} />
            <button className="btn" onClick={submit}>Save planting</button>
          </div>
        )}

        {selected && (
          <div className="card">
            <div className="label">{selected.species} · planted {selected.planted_year}</div>
            <div className="status-row">
              <span className="dot" style={{ background: STATUS_COLOR[selected.status] }} />
              <b>{selected.status}</b>
            </div>
            <div className="btns">
              {["alive", "dead", "cloned"].map((s) => (
                <button key={s} className="btn ghost" onClick={() => setStatus(s)}>{s}</button>
              ))}
            </div>
            {message && <div className="message">{message}</div>}
          </div>
        )}

        <div className="card">
          <div className="label">Plantings on the map <span className="count">{plantings.length}</span></div>
          {plantings.length === 0 && <div className="muted">None yet. Be the first.</div>}
          {plantings.map((p) => (
            <button key={p.id} className="row" onClick={() => openPlanting(p)}>
              <span className="dot" style={{ background: STATUS_COLOR[p.status] }} />
              <span>{p.species}</span>
              <span className="muted">{p.planted_year}</span>
            </button>
          ))}
        </div>
      </aside>

      <main className="main">
        <div className="mapwrap">
          <MapContainer center={[20, 78]} zoom={4} className="map">
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution="&copy; OpenStreetMap &copy; CARTO"
            />
            <ClickToPick onPick={onMapClick} />
            {plantings.map((p) => (
              <CircleMarker key={p.id} center={[p.lat, p.lon]} radius={9}
                pathOptions={{ color: STATUS_COLOR[p.status], fillColor: STATUS_COLOR[p.status], fillOpacity: 0.8 }}
                eventHandlers={{ click: () => openPlanting(p) }}>
                <Popup>{p.species} · {p.planted_year}</Popup>
              </CircleMarker>
            ))}
            {pick && <CircleMarker center={[pick.lat, pick.lon]} radius={6}
              pathOptions={{ color: "#22d3ee", fillColor: "#22d3ee", fillOpacity: 0.5 }} />}
          </MapContainer>
        </div>

        <section className="card timeline">
          <div className="tl-head">
            <div>
              <div className="label">Greenness timeline</div>
              <div className="muted small">
                {pick ? `${pick.lat.toFixed(3)}, ${pick.lon.toFixed(3)}` : "Pick a spot on the map"}
                {hover && ` · ${hover.year}: ${hover.ndvi == null ? "no data" : (hover.ndvi * 100).toFixed(1) + "% green"}`}
              </div>
            </div>
            <div className="range">
              <span>{range[0]}</span>
              <input type="range" min={FIRST} max={NOW} value={range[0]}
                onChange={(e) => setRange([Math.min(Number(e.target.value), range[1] - 1), range[1]])} />
              <input type="range" min={FIRST} max={NOW} value={range[1]}
                onChange={(e) => setRange([range[0], Math.max(Number(e.target.value), range[0] + 1)])} />
              <span>{range[1]}</span>
            </div>
          </div>

          {loadingTl && <div className="muted">Reading satellite history…</div>}
          <div className="muted small legend">
            Dimmed bars: before planting. Outlined bar: planting year. The timeline stops at {NOW} because later years haven't happened yet.
          </div>
          {shown.length > 0 && <Bars series={shown} onHover={setHover} plantedYear={selected?.planted_year} />}
          {shown.length > 0 && (
            <div className="axis"><span>{shown[0].year}</span><span>{shown[shown.length - 1].year}</span></div>
          )}

          {earliest && latest && (
            <div className="delta">
              <div>
                <div className="big">{(earliest.ndvi * 100).toFixed(1)}%</div>
                <div className="muted small">{earliest.year}</div>
              </div>
              <div className="arrow">→</div>
              <div>
                <div className="big">{(latest.ndvi * 100).toFixed(1)}%</div>
                <div className="muted small">{latest.year}</div>
              </div>
            </div>
          )}
        </section>
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
