"""Power of the three-group trial: 8 areas per group, 12 people completing in each."""
import json, numpy as np
from scipy import stats
rng = np.random.default_rng(7)
def power(d, k=8, m=12, icc=.05, r=.5, nsim=6000):
    n = 2 * k; arm = np.repeat([0, 1], k); ctry = np.tile(np.r_[np.zeros(k // 2), np.ones(k - k // 2)], 2); sb, sw = np.sqrt(icc), np.sqrt((1 - icc) / m); hit = 0; q = np.sqrt(1 - r * r)
    cb = rng.normal(0, sb, (nsim, n)); cf = r * cb + q * rng.normal(0, sb, (nsim, n)); eb = rng.normal(0, sw, (nsim, n)); ef = r * eb + q * rng.normal(0, sw, (nsim, n)); B, Y = cb + eb, cf + ef + d * arm; t = stats.t.ppf(.975, n - 4)
    for i in range(nsim):
        X = np.c_[np.ones(n), arm, B[i], ctry]; XtX = np.linalg.inv(X.T @ X); b = XtX @ X.T @ Y[i]; e = Y[i] - X @ b; hit += abs(b[1]) / np.sqrt(e @ e / (n - 4) * XtX[1, 1]) > t
    return hit / nsim
if __name__ == "__main__":
    D = np.round(np.arange(.1, 1.01, .05), 2); out = {str(i): [power(d, icc=i) for d in D] for i in (.02, .05, .10)}; json.dump(dict(d=D.tolist(), icc=out), open("power.json", "w"))
    for i, v in out.items(): print(i, "80% power at d =", round(float(np.interp(.8, v, D)), 2))
