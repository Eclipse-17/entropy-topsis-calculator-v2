import numpy as np
import pytest

from app.errors import CalculationError
from app.services.entropy import compute_entropy
from app.services.topsis import compute_ranks, compute_topsis
from tests.conftest import TYPES3, X3
from tests.reference import reference_entropy_topsis


def test_hand_computed_two_by_two():
    """X=[[3,4],[4,3]], w=(.5,.5), (Benefit, Cost). Norma kolom = 5 → R=[[.6,.8],[.8,.6]], Y=[[.3,.4],[.4,.3]].
    A+ = (0.4, 0.3), A- = (0.3, 0.4). A1: D+=D-... A1 = A- → V1 = 0; A2 = A+ → V2 = 1."""
    t = compute_topsis([[3, 4], [4, 3]], [0.5, 0.5], ["benefit", "cost"])
    np.testing.assert_allclose(t.column_norms, [5, 5])
    np.testing.assert_allclose(t.normalized, [[0.6, 0.8], [0.8, 0.6]])
    np.testing.assert_allclose(t.weighted, [[0.3, 0.4], [0.4, 0.3]])
    np.testing.assert_allclose(t.ideal_positive, [0.4, 0.3])
    np.testing.assert_allclose(t.ideal_negative, [0.3, 0.4])
    np.testing.assert_allclose(t.distance_positive, [np.sqrt(0.02), 0.0], atol=1e-12)
    np.testing.assert_allclose(t.distance_negative, [0.0, np.sqrt(0.02)], atol=1e-12)
    np.testing.assert_allclose(t.preference, [0.0, 1.0], atol=1e-12)
    assert t.order.tolist() == [1, 0]
    assert t.ranks.tolist() == [2, 1]


def test_dataset_3x3_matches_manual_calculation():
    w = compute_entropy(X3).weights
    t = compute_topsis(X3, w, TYPES3)
    np.testing.assert_allclose(t.column_norms, [13.928388, 12.884099, 13.928388], atol=1e-6)
    np.testing.assert_allclose(
        t.normalized,
        [[0.502571, 0.698535, 0.646162], [0.574367, 0.543305, 0.574367], [0.646162, 0.465690, 0.502571]],
        atol=1e-6,
    )
    np.testing.assert_allclose(
        t.weighted,
        [[0.106280, 0.403092, 0.136646], [0.121463, 0.313516, 0.121463], [0.136646, 0.268728, 0.106280]],
        atol=1e-6,
    )
    np.testing.assert_allclose(t.ideal_positive, [0.136646, 0.268728, 0.136646], atol=1e-6)
    np.testing.assert_allclose(t.ideal_negative, [0.106280, 0.403092, 0.106280], atol=1e-6)
    np.testing.assert_allclose(t.distance_positive, [0.137753, 0.049669, 0.030366], atol=1e-6)
    np.testing.assert_allclose(t.distance_negative, [0.030366, 0.092113, 0.137753], atol=1e-6)
    np.testing.assert_allclose(t.preference, [0.180622, 0.649682, 0.819378], atol=1e-6)
    assert t.order.tolist() == [2, 1, 0]
    assert t.ranks.tolist() == [3, 2, 1]


def test_cost_vs_benefit_changes_ideal_solutions_and_ranking():
    X = [[3, 4], [4, 3]]
    as_cost = compute_topsis(X, [0.5, 0.5], ["benefit", "cost"])
    as_benefit = compute_topsis(X, [0.5, 0.5], ["benefit", "benefit"])
    # Cost memakai min sebagai ideal positif; Benefit memakai max.
    assert as_cost.ideal_positive[1] == pytest.approx(0.3)
    assert as_benefit.ideal_positive[1] == pytest.approx(0.4)
    assert as_cost.ideal_negative[1] == pytest.approx(0.4)
    assert as_benefit.ideal_negative[1] == pytest.approx(0.3)
    # Pada Benefit-Benefit kedua alternatif simetris → Vi sama.
    assert as_benefit.preference[0] == pytest.approx(as_benefit.preference[1])
    assert as_cost.preference.tolist() != as_benefit.preference.tolist()


def test_all_cost_reverses_all_benefit_ordering():
    X = [[10, 20], [30, 50], [20, 35]]
    w = [0.4, 0.6]
    b = compute_topsis(X, w, ["benefit", "benefit"])
    c = compute_topsis(X, w, ["cost", "cost"])
    assert b.order.tolist() == c.order.tolist()[::-1]
    np.testing.assert_allclose(b.preference + c.preference, 1.0, atol=1e-12)


def test_zero_values_are_handled():
    t = compute_topsis([[0, 5], [10, 0], [4, 4]], [0.5, 0.5], ["benefit", "cost"])
    assert np.isfinite(t.preference).all()
    assert ((t.preference >= 0) & (t.preference <= 1)).all()


def test_all_zero_column_is_rejected():
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[0, 1], [0, 2]], [0.5, 0.5], ["benefit", "cost"])
    assert ei.value.code == "ZERO_COLUMN"


def test_zero_denominator_for_preference_is_rejected():
    """Semua bobot 0 → Y = 0 → A+ = A- = 0 → Di+ = Di- = 0 → Vi = 0/0."""
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, 2], [3, 4]], [0.0, 0.0], ["benefit", "cost"], ["A1", "A2"])
    assert ei.value.code == "ZERO_DENOMINATOR"
    assert "A1" in ei.value.message


def test_invalid_inputs():
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, 2], [3, 4]], [0.5, 0.5, 0.0], ["benefit", "cost"])
    assert ei.value.code == "DIMENSION_MISMATCH"
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, 2], [3, 4]], [0.5, 0.5], ["benefit", "maybe"])
    assert ei.value.code == "INVALID_CRITERIA_TYPE"
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, 2], [3, 4]], [0.5, -0.5], ["benefit", "cost"])
    assert ei.value.code == "INVALID_WEIGHTS"
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, -2], [3, 4]], [0.5, 0.5], ["benefit", "cost"])
    assert ei.value.code == "NEGATIVE_VALUE"
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[1, float("nan")], [3, 4]], [0.5, 0.5], ["benefit", "cost"])
    assert ei.value.code == "INVALID_VALUE"
    with pytest.raises(CalculationError) as ei:
        compute_topsis([[]], [], [])
    assert ei.value.code == "EMPTY_DATA"


def test_identical_alternatives_share_rank():
    X = [[5, 5], [5, 5], [1, 9]]
    t = compute_topsis(X, [0.5, 0.5], ["benefit", "benefit"])
    assert t.ranks[0] == t.ranks[1]


def test_compute_ranks_competition_ranking():
    ranks, order = compute_ranks(np.array([0.5, 0.9, 0.5, 0.1]))
    assert order.tolist() == [1, 0, 2, 3]
    assert ranks.tolist() == [2, 1, 2, 4]


def test_agreement_with_pure_python_reference_on_random_data():
    rng = np.random.default_rng(7)
    for _ in range(50):
        m, n = int(rng.integers(2, 9)), int(rng.integers(2, 7))
        X = rng.uniform(0.5, 100, size=(m, n)).round(3)
        types = ["benefit" if rng.random() < 0.5 else "cost" for _ in range(n)]
        w = compute_entropy(X).weights
        t = compute_topsis(X, w, types)
        ref = reference_entropy_topsis(X.tolist(), types)
        np.testing.assert_allclose(t.weighted, ref["y"], atol=1e-10)
        np.testing.assert_allclose(t.ideal_positive, ref["a_plus"], atol=1e-10)
        np.testing.assert_allclose(t.ideal_negative, ref["a_minus"], atol=1e-10)
        np.testing.assert_allclose(t.distance_positive, ref["dp"], atol=1e-10)
        np.testing.assert_allclose(t.distance_negative, ref["dn"], atol=1e-10)
        np.testing.assert_allclose(t.preference, ref["v"], atol=1e-10)
        assert ((t.preference >= 0) & (t.preference <= 1)).all()
