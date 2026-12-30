from __future__ import annotations

import base64
import json
import math
from dataclasses import dataclass
from pathlib import Path
from statistics import NormalDist

import numpy as np

DATA = Path(__file__).resolve().parent.parent / "assets" / "data"
PACE = {"older person": 3280 / 60, "planner": 4800 / 60}  # metres per minute
BREAK = 0.05  # a ward counts as left behind below this share


@dataclass(frozen=True)
class City:
    name: str
    lon: np.ndarray
    lat: np.ndarray
    p65: np.ndarray
    alone: np.ndarray
    heat: np.ndarray
    ward: np.ndarray
    wards: list
    site_lon: np.ndarray
    site_lat: np.ndarray
    site_kind: np.ndarray
    site_name: list
    kinds: list
    start: np.ndarray  # pairs of site s are start[s]:start[s + 1]
    point: np.ndarray
    metres: np.ndarray
    raw: dict

    @property
    def ward_total(self) -> np.ndarray:
        return np.bincount(self.ward, self.p65, len(self.wards))


def _un64(text: str, kind) -> np.ndarray:
    return np.frombuffer(base64.b64decode(text), dtype=kind)


def load_city(name: str) -> City:
    d = json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))
    p, s, q = d["points"], d["sites"], d["pairs"]
    x, y = _un64(p["x"], np.uint16).astype(float), _un64(p["y"], np.uint16).astype(float)
    to = lambda a, b: np.array(d["lonlat"]) @ np.vstack([a, b, np.ones(len(a)), a * a, a * b, b * b])
    lon, lat = to(x, y)
    slon, slat = to(np.array(s["x"], float), np.array(s["y"], float))
    return City(d["name"], lon, lat, _un64(p["p65"], np.float32).astype(float), _un64(p["alone"], np.float32).astype(float), _un64(p["heat"], np.float32).astype(float), _un64(p["ward"], np.uint8).astype(int), d["wards"], slon, slat, np.array(s["kind"]), s["name"], d["kinds"], np.r_[0, np.cumsum(q["count"])], _un64(q["idx"], np.uint16).astype(int), _un64(q["dist"], np.uint8).astype(float) * q["step"], d)


def load_evidence() -> dict:
    return json.loads((DATA / "evidence.json").read_text(encoding="utf-8"))


def nearest(city: City, places) -> np.ndarray:
    """Shortest walk in metres from every point to an open place (inf if none within 1.2 km)."""
    best = np.full(len(city.p65), np.inf)
    for s in places:
        k = slice(city.start[s], city.start[s + 1])
        np.minimum.at(best, city.point[k], city.metres[k])
    return best


def summarise(city: City, best: np.ndarray, metres: float) -> dict:
    ok = best <= metres
    ward = np.bincount(city.ward, city.p65 * ok, len(city.wards)) / city.ward_total
    return dict(people=float(city.p65[ok].sum()), share=float(city.p65[ok].sum() / city.p65.sum()), alone=float(city.alone[ok].sum() / city.alone.sum()), heat=float(city.heat[ok].sum() / city.heat.sum()), ward=ward, least=int(ward.argmin()), below=int((ward < BREAK).sum()), reached=ok)


def choose(city: City, count: int, metres: float, floor: float = 0.0) -> list[int]:
    """Add places one at a time. With floor > 0, first lift every ward to that share."""
    n = len(city.site_kind)
    keep = city.metres <= metres
    site = np.repeat(np.arange(n), np.diff(city.start))[keep]
    point = city.point[keep]
    seen, got, total, out = np.zeros(len(city.p65), bool), np.zeros(len(city.wards)), city.ward_total, []
    while len(out) < min(count, n):
        new = city.p65[point] * ~seen[point]
        need = np.maximum(0, floor * total - got)
        if floor > 0 and (need > 1e-6).any():
            add = np.bincount(site * len(total) + city.ward[point], new, n * len(total)).reshape(n, -1)
            gain = (np.minimum(add, need) / total).sum(1) + add.sum(1) * 1e-7
        else:
            gain = np.bincount(site, new, n)
        gain[out] = -1
        best = int(gain.argmax())
        if gain[best] <= 1e-6:
            break
        out.append(best)
        hit = point[site == best]
        fresh = hit[~seen[hit]]
        seen[fresh] = True
        got += np.bincount(city.ward[fresh], city.p65[fresh], len(total))
    return out


def _tq(prob: float, df: float) -> float:
    z = NormalDist().inv_cdf(prob)
    return z + (z**3 + z) / (4 * df) + (5 * z**5 + 16 * z**3 + 3 * z) / (96 * df**2) + (3 * z**7 + 19 * z**5 + 17 * z**3 - 15 * z) / (384 * df**3)


def _se(areas: int, people: int, icc: float) -> float:
    """Any shared place (two groups) against usual support (one group), a baseline summer and two trial summers."""
    t = 3
    v = icc * (0.8 + 0.2 * np.eye(t)) + (1 - icc) / people * (0.5 + 0.5 * np.eye(t))
    info, vi = np.zeros((t + 1, t + 1)), np.linalg.inv(v)
    for treated, k in ((1, 2 * areas), (0, areas)):
        x = np.zeros((t, t + 1))
        x[:, :t] = np.eye(t)
        x[1:, t] = treated
        info += k * x.T @ vi @ x
    return math.sqrt(np.linalg.inv(info)[t, t])


def trial_power(effect: float, areas: int, people: int, icc: float) -> float:
    """Chance of finding a true effect, in standard deviations. areas = neighbourhoods in each of the three groups."""
    return NormalDist().cdf(effect / _se(areas, people, icc) - _tq(0.975, 3 * areas - 3))


def detectable(areas: int, people: int, icc: float) -> float:
    df = 3 * areas - 3
    return (_tq(0.975, df) + _tq(0.8, df)) * _se(areas, people, icc)


def break_even(place_cost: float, home_cost: float, protection: float) -> float:
    """Regular users a shared place needs before it costs less than cooling homes."""
    return place_cost / (home_cost * protection)
