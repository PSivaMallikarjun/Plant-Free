# PlantFree

Track the trees you plant, see how green their location has become since planting, and get a short message back from an agent that reads the history.

## What it does

- **Record a planting** by clicking the map: species, location, year, and planter.
- **Track its status:** alive, dead, or cloned, with a timestamped history.
- **Greenness timeline:** pick a range from 1982 to this year and see the vegetation index (NDVI, shown as a percentage) for that spot, year by year. Years before planting are shown dimmed, so you can see what the land looked like before anyone planted there.
- **Future years are not shown.** Satellites can only observe what has already happened. A forecast would be a separate, clearly labeled model, which this version doesn't include.
- **Planter agent:** writes a short, encouraging message that compares the greenness at planting time with today and responds to the planting's status.

## Greenness data

Two sources are available:

- `estimate` (default): a built-in, deterministic estimator. Works offline. Good for demos. Its numbers are not real measurements.
- `earthengine`: real Landsat NDVI from Google Earth Engine (Landsat 4 for 1982 to 1983, Landsat 5 for 1984 to 2012, Landsat 8 for 2013 onward). Years with no usable clear scene show as "no data" rather than a guess.

To use real data:

```bash
pip install earthengine-api
earthengine authenticate
set EE_PROJECT=your-gcp-project-id        # Windows: set. macOS/Linux: export
set GREENNESS_PROVIDER=earthengine
```

Check the active source at http://127.0.0.1:8000/info.

## Run it

Backend (Python 3.10+):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (Node 18+), in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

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
| GET | `/plantings/{id}/timeline` | Series from the year planted |
| GET | `/plantings/{id}/message` | Agent's message to the planter |

## Roadmap

- Photo verification for planting claims
- Global greenness summary and leaderboards by region
- Notifications to planters when their area changes
- LLM-written messages in local languages

## License

Private project. All rights reserved.
