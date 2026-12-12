from datetime import date
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field

from . import store
from .agent import planter_message
from .greenness import get_provider

app = FastAPI(title="PlantFree")
provider = get_provider()
VALID_STATUS = {"alive", "dead", "cloned", "unknown"}
FIRST_YEAR = 1982  # earliest Landsat record used (Landsat 4)


def this_year():
    return date.today().year


@app.on_event("startup")
def startup():
    store.init_db()


class PlantingIn(BaseModel):
    species: str = Field(min_length=2)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    planted_year: Optional[int] = None
    planter_name: Optional[str] = None
    contact: Optional[str] = None


class StatusIn(BaseModel):
    status: str
    note: Optional[str] = None


@app.get("/info")
def info():
    return {"greenness_source": provider.name}


@app.post("/plantings")
def create_planting(body: PlantingIn):
    year = body.planted_year or date.today().year
    if year < FIRST_YEAR or year > this_year():
        raise HTTPException(400, f"planted_year must be between {FIRST_YEAR} and {this_year()}")
    pid, _ = store.execute(
        "INSERT INTO plantings (species, lat, lon, planted_year, planter_name, contact, created_at) "
        "VALUES (?,?,?,?,?,?,?)",
        (body.species, body.lat, body.lon, year, body.planter_name, body.contact, store.now()),
    )
    return {"id": pid, "planted_year": year}


@app.get("/plantings")
def list_plantings():
    _, rows = store.execute("SELECT * FROM plantings ORDER BY planted_year DESC")
    return {"plantings": rows}


@app.get("/plantings/{pid}")
def get_planting(pid: int):
    _, rows = store.execute("SELECT * FROM plantings WHERE id=?", (pid,))
    if not rows:
        raise HTTPException(404, "Planting not found")
    _, events = store.execute(
        "SELECT status, note, at FROM status_events WHERE planting_id=? ORDER BY at", (pid,)
    )
    return {**rows[0], "events": events}


@app.post("/plantings/{pid}/status")
def set_status(pid: int, body: StatusIn):
    if body.status not in VALID_STATUS:
        raise HTTPException(400, f"status must be one of {sorted(VALID_STATUS)}")
    _, rows = store.execute("SELECT id FROM plantings WHERE id=?", (pid,))
    if not rows:
        raise HTTPException(404, "Planting not found")
    store.execute("UPDATE plantings SET status=? WHERE id=?", (body.status, pid))
    store.execute(
        "INSERT INTO status_events (planting_id, status, note, at) VALUES (?,?,?,?)",
        (pid, body.status, body.note, store.now()),
    )
    return {"ok": True}


@app.get("/greenness")
def greenness(lat: float, lon: float, year: int = Query(..., ge=FIRST_YEAR, le=2100)):
    if year > this_year():
        raise HTTPException(400, "That year hasn't happened yet, so no satellite has observed it.")
    value = provider.ndvi(lat, lon, year)
    return {
        "year": year,
        "ndvi": None if value is None else round(value, 3),
        "percent_green": None if value is None else round(value * 100, 1),
        "source": provider.name,
    }


@app.get("/timeline")
def timeline(lat: float, lon: float, start: int = FIRST_YEAR, end: Optional[int] = None, step: int = 1):
    end = min(end or this_year(), this_year())
    start = max(start, FIRST_YEAR)
    if start > end or step < 1:
        raise HTTPException(400, "Invalid range")
    series = []
    for y in range(start, end + 1, step):
        v = provider.ndvi(lat, lon, y)
        series.append({"year": y, "ndvi": None if v is None else round(v, 3)})
    return {"lat": lat, "lon": lon, "source": provider.name, "series": series}


@app.get("/plantings/{pid}/timeline")
def planting_timeline(pid: int, end: Optional[int] = None):
    """Full satellite history of the spot, from 1982 up to today, including the
    years before the planting, so you can see what was there before."""
    _, rows = store.execute("SELECT * FROM plantings WHERE id=?", (pid,))
    if not rows:
        raise HTTPException(404, "Planting not found")
    p = rows[0]
    end = min(end or this_year(), this_year())
    series = []
    for y in range(FIRST_YEAR, end + 1):
        v = provider.ndvi(p["lat"], p["lon"], y)
        series.append({"year": y, "ndvi": None if v is None else round(v, 3)})
    return {**p, "source": provider.name, "series": series}


@app.get("/plantings/{pid}/message")
def planter_note(pid: int):
    _, rows = store.execute("SELECT * FROM plantings WHERE id=?", (pid,))
    if not rows:
        raise HTTPException(404, "Planting not found")
    p = rows[0]
    years = range(p["planted_year"], date.today().year + 1)
    series = [(y, provider.ndvi(p["lat"], p["lon"], y)) for y in years]
    return {"message": planter_message(p, series)}
