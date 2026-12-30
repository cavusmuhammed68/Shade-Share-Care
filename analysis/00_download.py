"""Fetch every open dataset the analysis needs into the current folder (about 150 MB)."""
import io, subprocess, zipfile
from pathlib import Path
import geopandas as gpd, pandas as pd, requests
ONS = "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/"
def save(url, path):
    if not Path(path).exists(): r = requests.get(url, timeout=600); r.raise_for_status(); Path(path).write_bytes(r.content)
def layer(name, where, path):
    if Path(path).exists(): return
    q = ONS + name + "/FeatureServer/0/query"; n = requests.get(q, params=dict(where=where, returnCountOnly="true", f="json"), timeout=60).json()["count"]; out = []
    while len(out) < n: out += requests.get(q, params=dict(where=where, outFields="*", outSR=27700, f="geojson", resultOffset=len(out), resultRecordCount=1000), timeout=180).json()["features"]
    gpd.GeoDataFrame.from_features(out, crs=27700).to_file(path, driver="GPKG")
G = "https://download.geofabrik.de/europe/united-kingdom/england/"; save(G + "west-midlands-latest.osm.pbf", "wm.osm.pbf"); save(G + "tyne-and-wear-latest.osm.pbf", "tw.osm.pbf")
Path("census").mkdir(exist_ok=True)
for t in ("ts007a", "ts003"):
    if not Path(f"census/census2021-{t}-oa.csv").exists(): zipfile.ZipFile(io.BytesIO(requests.get(f"https://www.nomisweb.co.uk/output/census/2021/census2021-{t}.zip", timeout=300).content)).extract(f"census2021-{t}-oa.csv", "census")
for city, key in (("Birmingham", "bham"), ("Newcastle upon Tyne", "ncl")): layer("OA_2021_EW_BGC_V2_RUC", f"LSOA21NM LIKE '{city} %'", f"oa_{key}.gpkg"); layer("LSOA_2021_EW_BSC_V4_RUC", f"LSOA21NM LIKE '{city} %'", f"lsoa21_{key}.gpkg")
if not Path("lsoa_ward.csv").exists():
    f = [a["attributes"] for lad in ("E08000025", "E08000021") for a in requests.get(ONS + "LSOA21_WD24_LAD24_EW_LU/FeatureServer/0/query", params=dict(where=f"LAD24CD='{lad}'", outFields="*", f="json", resultRecordCount=2000), timeout=60).json()["features"]]; pd.DataFrame(f).to_csv("lsoa_ward.csv", index=False)
if not Path("hw").exists(): subprocess.run(["git", "clone", "--depth", "1", "https://github.com/ehm-lab/UK-HW2026.git", "hw"], check=True)
if not Path("lsoashp").exists(): zipfile.ZipFile("hw/data/lsoashp.zip").extractall("lsoashp")
print("Downloads ready.")
