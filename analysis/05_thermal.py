"""Indicative heat balance of a west-facing flat and a shared lounge, Birmingham, summer 2026.

Two-node hourly model (air + internal mass). Inputs are drawn from plausible ranges for
UK flats, so every result is reported with a 10-90% range. It is not a compliance model.
"""
import json, numpy as np, pandas as pd
RNG = np.random.default_rng(42); LAT, LON = np.radians(52.48), -1.90
def weather():
    h = json.load(open("bham2026.json"))["hourly"]; d = pd.DataFrame(h); d["time"] = pd.to_datetime(d.time); return d.set_index("time").dropna()
def solar_vertical(d, az_deg):
    """Irradiance on a vertical facade (W/m2) from direct normal, diffuse and global horizontal."""
    t = d.index; n = t.dayofyear.values; utc = t.hour.values - 1 - 0.5                     # BST to UTC, hour-ending averages
    B = 2 * np.pi * (n - 81) / 364; eot = 9.87 * np.sin(2 * B) - 7.53 * np.cos(B) - 1.5 * np.sin(B); st = utc + LON / 15 + eot / 60
    dec = np.radians(23.45 * np.sin(2 * np.pi * (284 + n) / 365)); w = np.radians(15 * (st - 12)); sa = np.sin(LAT) * np.sin(dec) + np.cos(LAT) * np.cos(dec) * np.cos(w); alt = np.arcsin(np.clip(sa, -1, 1))
    az = np.arctan2(np.sin(w), np.cos(w) * np.sin(LAT) - np.tan(dec) * np.cos(LAT)) + np.pi                    # clockwise from north
    ci = np.cos(alt) * np.cos(az - np.radians(az_deg)); beam = np.where((alt > 0.03) & (ci > 0), d.direct_normal_irradiance.values * ci, 0)
    return beam + 0.5 * d.diffuse_radiation.values + 0.1 * d.shortwave_radiation.values
def simulate(To, I, occ, p, mode, cool=None, setp=26.0, hr=None):
    """mode: 'open' windows used when it is cooler outside; 'nightshut' windows kept shut from 22:00 to 07:00
    (noise, security); 'shade' outside shade and open windows."""
    n = len(To); Ta = Tm = To[:24].mean() + 3; T = np.empty(n); Q = np.zeros(n); V = p["floor"] * 2.5; Ca = 1.2 * 1005 * V * 5; Cm = p["mass"] * 1e3 * p["floor"]; hm = 9.0 * 2.2 * p["floor"]
    UA = p["Uw"] * p["wall"] + p["Ug"] * p["glass"]; g = p["g"] * 0.75 * p["glass"] * ((1 - p["shade"]) if mode == "shade" else 1); fresh = p.get("fresh", 0)
    for i in range(n):
        gain = p["app"] * (1 if occ[i] else .5) + 75 * p["people"] * occ[i] + g * I[i]; vent = 1.2 * 1005 * fresh * p["people"] * occ[i] / 1000
        for _ in range(12):
            ach = p["inf"] + (p["purge"] if (not (mode == "nightshut" and (hr[i] >= 22 or hr[i] < 7)) and Ta > 23 and To[i] < Ta) else 0); Hv = 1.2 * 1005 * V * ach / 3600 + vent; q = 0
            if cool is not None and cool[i]:
                q = max(0, gain * .6 + (UA + Hv) * (To[i] - setp) + hm * (Tm - setp) + (Ta - setp) * Ca / 300); Q[i] += q / 12
            Ta += 300 / Ca * (gain * .6 + (UA + Hv) * (To[i] - Ta) + hm * (Tm - Ta) - q); Tm += 300 / Cm * (gain * .4 + hm * (Ta - Tm))
        T[i] = Ta
    return T, Q
def draw(kind):
    u = RNG.uniform
    f = dict(Uw=u(.35, 1.6), Ug=u(1.6, 3.0), g=u(.6, .76), mass=u(90, 260), inf=u(.2, .6), purge=u(1.5, 5), shade=u(.65, .85))
    if kind == "flat": f.update(floor=u(14, 22), wall=u(6, 10), glass=u(2.6, 4.6), app=u(50, 130), people=1)
    else: f.update(floor=u(55, 85), wall=u(22, 34), glass=u(8, 15), app=u(200, 500), people=20, fresh=u(8, 12))
    return f
if __name__ == "__main__":
    d = weather(); To = d.temperature_2m.values; hr = d.index.hour.values; Iw = solar_vertical(d, 270); print("peak west irradiance", round(Iw.max())); occ = np.ones(len(d), bool)
    N = 200; R = {m: np.empty((N, len(d))) for m in ("open", "nightshut", "shade")}
    for k in range(N):
        p = draw("flat")
        for m in R: R[m][k] = simulate(To, Iw, occ, p, m, hr=hr)[0]
    wk = (d.index >= "2026-06-21") & (d.index < "2026-06-29"); out = dict(time=[str(t) for t in d.index[wk]], outdoor=To[wk].round(1).tolist())
    for m in R: out[m] = {q: np.percentile(R[m][:, wk], v, axis=0).round(2).tolist() for q, v in (("lo", 10), ("mid", 50), ("hi", 90))}
    H = {}
    for m in R:
        dh = np.clip(R[m] - 26, 0, None); tot = dh.sum(1); hrs = (R[m] > 26).sum(1); closed = ~((hr >= 9) & (hr < 17)); H[m] = dict(hours26=np.percentile(hrs, [10, 50, 90]).round(0).tolist(), dh=np.percentile(tot, [10, 50, 90]).round(0).tolist(), after=np.percentile((dh * closed).sum(1) / np.maximum(tot, 1e-9), [10, 50, 90]).round(3).tolist(), peak_hour=int(np.bincount(hr, weights=np.median(dh, 0)).argmax()))
    by = {m: [float(np.median(np.clip(R[m][:, hr == h] - 26, 0, None).sum(1))) for h in range(24)] for m in R}
    print("outdoor hours>26", int((To > 26).sum())); print(json.dumps(H, indent=0)); out["summary"] = H; out["byhour"] = by
    # electricity to hold 26C from 10:00 to 22:00 on days whose maximum reaches 27C
    dm = pd.Series(To, d.index).resample("D").max(); hot = set(dm[dm >= 27].index); on = np.array([(t.normalize() in hot) and 10 <= t.hour < 22 for t in d.index]); hrs = on.sum(); print("hot days", len(hot), "cooled hours", hrs)
    E = {"flat": [], "flat_shade": [], "lounge": [], "lounge_shade": []}
    for k in range(120):
        cop = RNG.uniform(2.8, 4.2); pf, pl = draw("flat"), draw("lounge")
        for nm, p, m in (("flat", pf, "open"), ("flat_shade", pf, "shade"), ("lounge", pl, "open"), ("lounge_shade", pl, "shade")):
            oc = occ if "flat" in nm else on; E[nm].append(simulate(To, Iw, oc, p, m, on, hr=hr)[1].sum() / 1000 / cop)
    E = {k: np.array(v) for k, v in E.items()}; q = lambda a: np.percentile(a, [10, 50, 90]).round(2).tolist()
    out["energy"] = dict(cooled_hours=int(hrs), hot_days=len(hot), flat_kwh=q(E["flat"]), flat_shade_kwh=q(E["flat_shade"]), lounge_kwh=q(E["lounge"]), lounge_shade_kwh=q(E["lounge_shade"]), per_person_ratio=q(E["lounge"] / 20 / E["flat"]), per_person_ratio_shade=q(E["lounge_shade"] / 20 / E["flat_shade"]))
    print(json.dumps(out["energy"], indent=0)); json.dump(out, open("thermal.json", "w"))
