"""The numbers quoted in the proposal and on the website must come out of the code."""
import pytest

from cwr import PACE, break_even, choose, detectable, load_city, nearest, summarise

TEN = 10 * PACE["older person"]


@pytest.fixture(scope="module")
def bham():
    return load_city("birmingham")


@pytest.fixture(scope="module")
def ncl():
    return load_city("newcastle")


def share(city, kinds, metres=TEN):
    return summarise(city, nearest(city, [i for i, k in enumerate(city.site_kind) if k in kinds]), metres)["share"]


def test_reach_birmingham(bham):
    assert share(bham, {0, 1}) == pytest.approx(0.16, abs=0.005)
    assert share(bham, {0, 1}, 10 * PACE["planner"]) == pytest.approx(0.34, abs=0.005)
    assert share(bham, {0, 1, 2, 3}) == pytest.approx(0.56, abs=0.005)


def test_reach_newcastle(ncl):
    assert share(ncl, {0, 1}) == pytest.approx(0.30, abs=0.005)
    assert share(ncl, {0, 1, 2, 3}) == pytest.approx(0.61, abs=0.005)


def test_fairness(bham):
    best, fair = (summarise(bham, nearest(bham, bham.raw["picks"][k]), TEN) for k in ("best", "fair"))
    assert best["below"] == 18 and fair["below"] == 0
    assert best["share"] == pytest.approx(0.191, abs=0.002) and fair["share"] == pytest.approx(0.1755, abs=0.002)


def test_quick_search_is_close_to_exact(bham):
    quick = summarise(bham, nearest(bham, choose(bham, 60, TEN)), TEN)
    assert quick["share"] >= 0.98 * 0.191
    assert summarise(bham, nearest(bham, choose(bham, 60, TEN, 0.10)), TEN)["below"] == 0


def test_trial_and_cost():
    assert round(detectable(8, 16, 0.05), 2) == 0.27  # both countries, 24 areas
    assert round(detectable(4, 16, 0.05), 2) == 0.41  # UK only, 12 areas
    assert break_even(12_500, 2_500, 1.0) == 5
