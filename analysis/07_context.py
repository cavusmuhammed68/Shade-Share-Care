"""Parks, waterways and main roads, used only as background on the maps."""
import sys, geopandas as gpd, pandas as pd, osmium, shapely
from shapely.geometry import LineString, Polygon
ROADS = {"motorway": 1, "trunk": 1, "primary": 2, "secondary": 3}
class C(osmium.SimpleHandler):
    def __init__(s, b): super().__init__(); s.b = b; s.r = []; s.a = []
    def way(s, w):
        h = w.tags.get("highway"); v = w.tags.get("waterway"); k = ROADS.get(h) and "road" or (v in ("river", "canal") and "water" or None)
        if not k: return
        p = [(n.lon, n.lat) for n in w.nodes if n.location.valid()]
        if len(p) > 1 and s.b[0] < p[0][0] < s.b[2] and s.b[1] < p[0][1] < s.b[3]: s.r.append(dict(kind=k, rank=ROADS.get(h, 0), geometry=LineString(p)))
    def area(s, a):
        t = a.tags; park = t.get("leisure") in ("park", "nature_reserve", "golf_course") or t.get("landuse") in ("cemetery", "recreation_ground", "forest") or t.get("natural") == "wood"; wat = t.get("natural") == "water"
        if not (park or wat): return
        for r in a.outer_rings():
            p = [(n.lon, n.lat) for n in r if n.location.valid()]
            if len(p) > 3 and s.b[0] < p[0][0] < s.b[2] and s.b[1] < p[0][1] < s.b[3]: s.a.append(dict(kind="park" if park else "lake", geometry=Polygon(p)))
for pbf, key in zip(sys.argv[1::2], sys.argv[2::2]):
    g = gpd.read_file(f"oa_{key}.gpkg"); u = g.geometry.union_all(); buf = u.buffer(400); b = gpd.GeoSeries([buf], crs=27700).to_crs(4326).total_bounds
    h = C(b); h.apply_file(pbf, locations=True, idx="flex_mem")
    L = gpd.clip(gpd.GeoDataFrame(h.r, crs=4326).to_crs(27700), buf); A = gpd.GeoDataFrame(h.a, crs=4326).to_crs(27700); A["geometry"] = A.buffer(0); A = gpd.clip(A[A.area > 15000], u)
    L.to_file(f"lines_{key}.gpkg", driver="GPKG"); A.to_file(f"areas_{key}.gpkg", driver="GPKG"); gpd.GeoDataFrame(geometry=[u.buffer(5).simplify(15)], crs=27700).to_file(f"city_{key}.gpkg", driver="GPKG"); print(key, len(L), len(A))
