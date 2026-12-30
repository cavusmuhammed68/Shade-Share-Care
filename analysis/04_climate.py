"""Hours above 26 °C each summer, 1991-2026, from ERA5 through the Open-Meteo archive."""
import requests, pandas as pd, time, json
C = {"Birmingham": (52.48, -1.90, "Europe/London"), "Newcastle upon Tyne": (54.97, -1.61, "Europe/London"), "Nantong": (31.98, 120.89, "Asia/Shanghai")}
out = []
for c, (la, lo, tz) in C.items():
    for y0 in range(1991, 2027, 6):
        y1 = min(y0 + 5, 2026); end = f"{y1}-12-31" if y1 < 2026 else "2026-10-31"
        for k in range(6):
            r = requests.get("https://archive-api.open-meteo.com/v1/archive", params=dict(latitude=la, longitude=lo, start_date=f"{y0}-01-01", end_date=end, hourly="temperature_2m", timezone=tz), timeout=180)
            if r.ok: break
            print(c, y0, r.status_code, r.text[:120]); time.sleep(20)
        h = r.json()["hourly"]; d = pd.DataFrame({"t": pd.to_datetime(h["time"]), "T": h["temperature_2m"]}); d["city"] = c; out.append(d); time.sleep(2)
d = pd.concat(out); d["y"] = d.t.dt.year; s = d[d.t.dt.month.between(5, 9)]
H = s.assign(h26=s["T"] >= 26, dh=(s["T"] - 26).clip(lower=0)).groupby(["city", "y"]).agg(h26=("h26", "sum"), dh=("dh", "sum"), tmax=("T", "max"), n=("T", "count")).reset_index()
H.to_csv("hours26.csv", index=False); print(H.pivot(index="y", columns="city", values="h26").tail(12).to_string()); print(H.groupby("city").h26.describe().round(0).to_string()); print(H.pivot(index="y", columns="city", values="tmax").tail(4))

r = requests.get("https://archive-api.open-meteo.com/v1/archive", params=dict(latitude=52.48, longitude=-1.90, start_date="2026-05-01", end_date="2026-09-30", hourly="temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation,direct_normal_irradiance,diffuse_radiation", timezone="Europe/London"), timeout=120)
json.dump(r.json(), open("bham2026.json", "w"))          # hourly weather for the flat model
