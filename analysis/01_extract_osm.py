"""Extract the walking network and candidate cool places from OpenStreetMap.

Input : <region>.osm.pbf (Geofabrik) and the city's output-area polygons.
Output: net_<city>.npz (nodes, edges, lengths) and places_<city>.gpkg
"""
import sys, numpy as np, geopandas as gpd, pandas as pd, osmium
from pyproj import Transformer
from shapely.geometry import Point

NO_WALK = {"motorway", "motorway_link", "construction", "proposed", "raceway", "bus_guideway", "abandoned", "platform", "corridor", "elevator"}
KINDS = {
    "library": lambda t: t.get("amenity") == "library",
    "community centre": lambda t: t.get("amenity") == "community_centre",
    "place of worship": lambda t: t.get("amenity") == "place_of_worship",
    "leisure centre": lambda t: t.get("leisure") == "sports_centre",
}

class Ways(osmium.SimpleHandler):
    def __init__(self, bbox):
        super().__init__(); self.b = bbox; self.ways = []; self.nodes = {}; self.res = set()
    def way(self, w):
        h = w.tags.get("highway")
        if not h or h in NO_WALK: return
        if w.tags.get("foot") in ("no", "private", "use_sidepath"): return
        if w.tags.get("access") in ("no", "private") and w.tags.get("foot") not in ("yes", "designated", "permissive"): return
        if w.tags.get("area") == "yes": return
        ids = []
        x0, y0, x1, y1 = self.b
        for n in w.nodes:
            if not n.location.valid(): ids.append(None); continue
            lo, la = n.location.lon, n.location.lat
            if x0 <= lo <= x1 and y0 <= la <= y1:
                self.nodes[n.ref] = (lo, la); ids.append(n.ref)
            else: ids.append(None)
        self.ways.append(ids)
        if h in ("residential", "living_street"): self.res.update(i for i in ids if i)

class Places(osmium.SimpleHandler):
    def __init__(self, bbox): super().__init__(); self.b = bbox; self.rows = []
    def _add(self, t, lon, lat, oid):
        x0, y0, x1, y1 = self.b
        if not (x0 <= lon <= x1 and y0 <= lat <= y1): return
        if any(k.startswith(("disused:", "abandoned:", "demolished:")) for k in dict(t)): return
        for k, f in KINDS.items():
            if f(t):
                self.rows.append(dict(osm=oid, kind=k, name=t.get("name", ""), hours=t.get("opening_hours", ""), religion=t.get("religion", ""), wheelchair=t.get("wheelchair", ""), lon=lon, lat=lat)); return
    def node(self, n):
        if n.tags and n.location.valid(): self._add(n.tags, n.location.lon, n.location.lat, f"n{n.id}")
    def area(self, a):
        if not any(f(a.tags) for f in KINDS.values()): return
        pts = [(n.lon, n.lat) for r in a.outer_rings() for n in r if n.location.valid()]
        if pts:
            p = np.array(pts); self._add(a.tags, p[:, 0].mean(), p[:, 1].mean(), ("w" if a.from_way() else "r") + str(a.orig_id()))

def main(pbf, oa, key):
    g = gpd.read_file(oa); buf = gpd.GeoSeries([g.geometry.union_all().buffer(1500)], crs=27700)
    bbox = tuple(buf.to_crs(4326).total_bounds)
    h = Ways(bbox); h.apply_file(pbf, locations=True, idx="flex_mem")
    ids = np.fromiter(h.nodes, dtype=np.int64); pos = {i: k for k, i in enumerate(ids)}
    ll = np.array([h.nodes[i] for i in ids]); x, y = Transformer.from_crs(4326, 27700, always_xy=True).transform(ll[:, 0], ll[:, 1])
    e = [(pos[a], pos[b]) for w in h.ways for a, b in zip(w[:-1], w[1:]) if a and b and a != b]
    e = np.unique(np.sort(np.array(e), axis=1), axis=0); L = np.hypot(x[e[:, 0]] - x[e[:, 1]], y[e[:, 0]] - y[e[:, 1]])
    res = np.array([i in h.res for i in ids])
    np.savez_compressed(f"net_{key}.npz", x=x, y=y, e=e, L=L, residential=res)
    p = Places(bbox); p.apply_file(pbf, locations=True, idx="flex_mem")
    d = pd.DataFrame(p.rows).drop_duplicates("osm")
    pg = gpd.GeoDataFrame(d, geometry=gpd.points_from_xy(d.lon, d.lat), crs=4326).to_crs(27700)
    pg = pg[pg.within(buf.iloc[0].buffer(-500))]
    # one entry per place: same kind and name within 60 m is a duplicate mapping
    pg = pg.sort_values("osm", ascending=False).reset_index(drop=True); keep = []
    for i, r in pg.iterrows():
        if any(pg.at[j, "kind"] == r.kind and r.geometry.distance(pg.at[j, "geometry"]) < 60 and (pg.at[j, "name"] == r["name"] or not r["name"]) for j in keep): continue
        keep.append(i)
    pg = pg.loc[keep]; pg.to_file(f"places_{key}.gpkg", driver="GPKG")
    print(key, "nodes", len(ids), "edges", len(e), "km", round(L.sum() / 1000), "| places", pg.kind.value_counts().to_dict(), "| with hours", (pg.hours != "").groupby(pg.kind).sum().to_dict())

if __name__ == "__main__": main(*sys.argv[1:4])
