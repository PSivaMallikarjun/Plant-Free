<img width="1638" height="1061" alt="image" src="https://github.com/user-attachments/assets/57f6b3a0-c32b-4d13-b62b-beeab41b70f7" />
# PlantFree

Track the trees you plant. See how green the spot has become since planting, and get a short message from an agent that reads the history.

## What it does

- **Record a planting** by clicking the map. Add the species, your name, and the year planted.
- **Track status** as alive, dead, or cloned. Each change is saved with a timestamp.
- **Greenness timeline** from 1982 to today, shown as NDVI (vegetation index) percentages for the spot, year by year. Years before planting are dimmed, so you can see what the land looked like before anyone planted there.
- **Planter agent** writes a short message comparing the greenness at planting with today, and responds to the planting's status.
- **Future years are not shown.** Satellites can only observe what has already happened. A forecast would be a separate, labeled model, and this version doesn't include one.

## Map and data sources

- **Map:** OpenStreetMap tiles, free and open source, no API key needed.
- **Greenness:** two options.
  - `estimate` (default): a built-in, deterministic estimator. It works offline and is good for demos. Its numbers are not real measurements.
  - `earthengine`: real Landsat NDVI from Google Earth Engine. Landsat 4 covers 1982 to 1983, Landsat 5 covers 1984 to 2012, and Landsat 8 covers 2013 onward. Years without a usable clear scene show as "no data" instead of a guess.

To use real data:

```bash
pip install earthengine-api
earthengine authenticate
set EE_PROJECT=your-gcp-project-id        # Windows: set. macOS/Linux: export
set GREENNESS_PROVIDER=earthengine
```

Check which source is active at http://127.0.0.1:8000/info.

## Tech stack

- **Backend:** Python, FastAPI, SQLite
- **Frontend:** React, Vite, Leaflet (react-leaflet)

## Project layout

```
PlantFree/
├── backend/
│   ├── app/
│   │   ├── main.py          # API routes
│   │   ├── greenness.py     # Estimator and Earth Engine providers
│   │   ├── agent.py         # Planter message logic
│   │   └── store.py         # SQLite storage
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx          # Map, planting form, timeline
    │   ├── api.js           # Backend client
    │   ├── main.jsx
    │   └── styles.css
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## Run it locally

You need Python 3.10+ and Node.js 18+.

### 1. Start the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Wait for `Application startup complete`. Interactive API docs are at http://127.0.0.1:8000/docs.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend sends `/api` requests to the backend on port 8000, so both servers must be running.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/info` | Active greenness source |
| POST | `/plantings` | Record a planting |
| GET | `/plantings` | List plantings |
| GET | `/plantings/{id}` | One planting with its status history |
| POST | `/plantings/{id}/status` | Set alive, dead, cloned, or unknown |
| GET | `/greenness?lat&lon&year` | Greenness for one year |
| GET | `/timeline?lat&lon&start&end` | Greenness series for a location |
| GET | `/plantings/{id}/timeline` | Full history for a planting's spot |
| GET | `/plantings/{id}/message` | The agent's message to the planter |

## Roadmap

- Photo verification for planting claims
- Global greenness summary and leaderboards by region
- Notifications to planters when their area changes
- Forecast mode, clearly labeled as a model
- LLM-written messages in local languages

## License

Private project. All rights reserved.
## License

Private project. All rights reserved.
