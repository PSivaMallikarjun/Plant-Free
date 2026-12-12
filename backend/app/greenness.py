"""Greenness (NDVI-style, 0 to 1) providers.

- EstimateProvider: built-in, works offline, deterministic. Good for demos.
- EarthEngineProvider: real Landsat NDVI via Google Earth Engine. Needs
  `pip install earthengine-api`, `earthengine authenticate`, and the env var
  EE_PROJECT set to your Google Cloud project id.
Set GREENNESS_PROVIDER=earthengine to switch.
"""
import hashlib
import math
import os


class EstimateProvider:
    name = "estimate"

    def ndvi(self, lat, lon, year):
        # Stable pseudo-random base per location, plus a gentle recovery trend
        # over time for locations that were planted, so the demo timeline moves.
        h = int(hashlib.sha256(f"{round(lat, 2)},{round(lon, 2)}".encode()).hexdigest()[:8], 16)
        base = 0.25 + (h % 500) / 1000.0           # 0.25 to 0.75
        seasonal = 0.05 * math.sin(year / 3.0)
        trend = 0.002 * (year - 1990)
        return max(0.0, min(1.0, base + seasonal + trend))


class EarthEngineProvider:
    name = "earthengine"

    def __init__(self):
        import ee  # imported lazily so the app runs without it
        project = os.environ.get("EE_PROJECT")
        ee.Initialize(project=project) if project else ee.Initialize()
        self.ee = ee

    def _collection(self, year):
        # Landsat 4 covers 1982 to 1993, Landsat 5 covers 1984 to 2012,
        # Landsat 8 covers 2013 onward. Landsat 9 is not used to keep the bands simple.
        if year >= 2013:
            return "LANDSAT/LC08/C02/T1_L2", "SR_B5", "SR_B4"  # NIR, Red
        if year >= 1984:
            return "LANDSAT/LT05/C02/T1_L2", "SR_B4", "SR_B3"
        return "LANDSAT/LT04/C02/T1_L2", "SR_B4", "SR_B3"

    def ndvi(self, lat, lon, year):
        ee = self.ee
        coll_id, nir, red = self._collection(year)
        point = ee.Geometry.Point([lon, lat]).buffer(250)
        scene = (
            ee.ImageCollection(coll_id)
            .filterBounds(point)
            .filterDate(f"{year}-01-01", f"{year}-12-31")
            .filter(ee.Filter.lt("CLOUD_COVER", 30))
        )

        def to_ndvi(img):
            n = img.select(nir).multiply(0.0000275).add(-0.2)
            r = img.select(red).multiply(0.0000275).add(-0.2)
            return n.subtract(r).divide(n.add(r)).rename("ndvi")

        mean = scene.map(to_ndvi).mean().reduceRegion(
            reducer=ee.Reducer.mean(), geometry=point, scale=30
        ).get("ndvi")
        value = mean.getInfo()
        if value is None:
            return None  # no usable scenes that year
        return max(0.0, min(1.0, float(value)))


def get_provider():
    if os.environ.get("GREENNESS_PROVIDER", "estimate").lower() == "earthengine":
        try:
            return EarthEngineProvider()
        except Exception as e:  # fall back rather than crash the app
            print(f"Earth Engine unavailable, using estimates: {e}")
    return EstimateProvider()
