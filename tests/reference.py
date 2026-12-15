"""Implementasi referensi MURNI Python (modul `math`, tanpa NumPy) untuk memverifikasi hasil backend.

Sengaja ditulis ulang secara terpisah dari app/services agar menjadi pembanding independen.
"""
from __future__ import annotations

import math


def reference_entropy_topsis(X, types):
    m, n = len(X), len(X[0])
    col_sum = [sum(X[i][j] for i in range(m)) for j in range(n)]
    p = [[X[i][j] / col_sum[j] for j in range(n)] for i in range(m)]
    k = 1 / math.log(m)
    e = [-k * sum(p[i][j] * math.log(p[i][j]) for i in range(m) if p[i][j] > 0) for j in range(n)]
    d = [1 - ej for ej in e]
    w = [dj / sum(d) for dj in d]

    norm = [math.sqrt(sum(X[i][j] ** 2 for i in range(m))) for j in range(n)]
    r = [[X[i][j] / norm[j] for j in range(n)] for i in range(m)]
    y = [[w[j] * r[i][j] for j in range(n)] for i in range(m)]
    pick = lambda t, hi, lo: hi if t == "benefit" else lo  # noqa: E731
    a_plus = [pick(types[j], max(y[i][j] for i in range(m)), min(y[i][j] for i in range(m))) for j in range(n)]
    a_minus = [pick(types[j], min(y[i][j] for i in range(m)), max(y[i][j] for i in range(m))) for j in range(n)]
    dp = [math.sqrt(sum((y[i][j] - a_plus[j]) ** 2 for j in range(n))) for i in range(m)]
    dn = [math.sqrt(sum((y[i][j] - a_minus[j]) ** 2 for j in range(n))) for i in range(m)]
    v = [dn[i] / (dp[i] + dn[i]) for i in range(m)]
    return dict(p=p, k=k, e=e, d=d, w=w, r=r, y=y, a_plus=a_plus, a_minus=a_minus, dp=dp, dn=dn, v=v)
