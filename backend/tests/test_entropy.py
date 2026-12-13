import math

import numpy as np
import pytest

from app.errors import CalculationError
from app.services.entropy import compute_entropy
from tests.conftest import X3
from tests.reference import reference_entropy_topsis

TYPES = ["benefit", "cost", "benefit"]


def test_dataset_3x3_matches_manual_calculation():
    """Nilai acuan dihitung manual: mis. p11 = 7/24 = 0.291667, k = 1/ln 3 = 0.910239."""
    r = compute_entropy(X3)
    assert r.m == 3 and r.n == 3
    assert r.k == pytest.approx(0.910239, abs=1e-6)
    np.testing.assert_allclose(r.column_sums, [24, 22, 24])
    np.testing.assert_allclose(
        r.proportions,
        [[0.291667, 0.409091, 0.375], [0.333333, 0.318182, 0.333333], [0.375, 0.272727, 0.291667]],
        atol=1e-6,
    )
    np.testing.assert_allclose(r.entropy, [0.995247, 0.987030, 0.995247], atol=1e-6)
    np.testing.assert_allclose(r.diversification, [0.004753, 0.012970, 0.004753], atol=1e-6)
    np.testing.assert_allclose(r.weights, [0.211474, 0.577053, 0.211474], atol=1e-6)
    assert r.weights.sum() == pytest.approx(1.0, abs=1e-12)


def test_plogp_matrix_values():
    r = compute_entropy(X3)
    assert r.plogp[0, 0] == pytest.approx((7 / 24) * math.log(7 / 24), abs=1e-12)
    assert np.all(r.plogp <= 0)


def test_binary_entropy_known_value_and_uniform_column_gets_zero_weight():
    # Kolom 1 seragam → e = 1, d = 0. Kolom 2: p = (0.25, 0.75) → entropi biner H = 0.811278 (dalam bit, k = 1/ln 2).
    r = compute_entropy([[1, 1], [1, 3]])
    assert r.entropy[0] == pytest.approx(1.0, abs=1e-12)
    assert r.entropy[1] == pytest.approx(0.8112781244591328, abs=1e-12)
    np.testing.assert_allclose(r.weights, [0.0, 1.0], atol=1e-12)


def test_zero_value_contributes_zero_and_is_not_nan():
    # p = (0, 1) → pij ln pij = 0 untuk kedua sel → e = 0, d = 1. Kolom 2 seragam → d = 0.
    r = compute_entropy([[0, 2], [5, 2]])
    assert r.proportions[0, 0] == 0.0
    assert r.plogp[0, 0] == 0.0
    assert not np.isnan(r.plogp).any()
    assert r.entropy[0] == pytest.approx(0.0, abs=1e-12)
    np.testing.assert_allclose(r.weights, [1.0, 0.0], atol=1e-12)


def test_zero_in_larger_matrix_is_finite():
    r = compute_entropy([[0, 3, 1], [2, 0, 1], [4, 5, 0], [6, 1, 8]])
    for arr in (r.proportions, r.plogp, r.entropy, r.diversification, r.weights):
        assert np.isfinite(arr).all()
    assert r.weights.sum() == pytest.approx(1.0)


def test_all_zero_column_is_rejected():
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[0, 1], [0, 2]])
    assert ei.value.code == "ZERO_COLUMN"
    assert ei.value.details["columns"] == [0]


def test_single_alternative_is_rejected():
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[1, 2, 3]])
    assert ei.value.code == "TOO_FEW_ALTERNATIVES"


@pytest.mark.parametrize("bad", [[], [[]], None])
def test_empty_input_is_rejected(bad):
    with pytest.raises((CalculationError, ValueError, TypeError)):
        compute_entropy(bad)


def test_empty_matrix_error_code():
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[]])
    assert ei.value.code == "EMPTY_DATA"


def test_negative_value_is_rejected():
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[1, 2], [-1, 3]])
    assert ei.value.code == "NEGATIVE_VALUE"


@pytest.mark.parametrize("bad", [float("nan"), float("inf"), -float("inf")])
def test_non_finite_is_rejected(bad):
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[1, 2], [bad, 3]])
    assert ei.value.code in ("INVALID_VALUE", "NEGATIVE_VALUE")


def test_weights_not_normalizable_when_all_columns_uniform():
    """Semua dj = 0 → Σdj = 0 → wj = dj/Σdj tidak terdefinisi."""
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[5, 7, 9], [5, 7, 9], [5, 7, 9]])
    assert ei.value.code == "WEIGHTS_NOT_NORMALIZABLE"


def test_practically_uniform_data_is_rejected_not_nan():
    """Perbedaan ~1e-9 membuat Σdj ≈ 1e-19 (< toleransi 1e-12): diperlakukan seragam, bukan menghasilkan NaN."""
    with pytest.raises(CalculationError) as ei:
        compute_entropy([[1.0, 100.0], [1.0 + 1e-9, 100.0], [1.0, 100.0 + 1e-9]])
    assert ei.value.code == "WEIGHTS_NOT_NORMALIZABLE"


def test_slightly_varying_data_gives_finite_weights():
    r = compute_entropy([[1.0, 100.0], [1.001, 100.0], [1.0, 100.2]])
    assert np.isfinite(r.weights).all()
    assert r.weights.sum() == pytest.approx(1.0)


def test_invariants_and_agreement_with_pure_python_reference_on_random_data():
    rng = np.random.default_rng(42)
    for _ in range(50):
        m, n = int(rng.integers(2, 9)), int(rng.integers(1, 7))
        X = rng.uniform(0.1, 100, size=(m, n)).round(3)
        if rng.random() < 0.5:
            X[rng.integers(0, m), rng.integers(0, n)] = 0.0
        if (X.sum(axis=0) == 0).any():
            continue
        r = compute_entropy(X)
        ref = reference_entropy_topsis(X.tolist(), ["benefit"] * n)
        np.testing.assert_allclose(r.entropy, ref["e"], atol=1e-10)
        np.testing.assert_allclose(r.weights, ref["w"], atol=1e-10)
        assert (r.entropy >= 0).all() and (r.entropy <= 1).all()
        assert r.weights.sum() == pytest.approx(1.0, abs=1e-12)
        np.testing.assert_allclose(r.proportions.sum(axis=0), 1.0, atol=1e-12)
