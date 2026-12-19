"""Amounts from the 20 Dec review. Cards and missing action sequences are synthetic."""
from dataclasses import replace
import logging
from types import SimpleNamespace

import pytest
from chipzen import Card, GameState
from chipzen_entry import observation, bot_for_strategy
from decision_audit import review, river_sweep, summarize, play
from pokerbots_sdk import load_strategy
from pokerbots_sdk.call_price import call_price
from pokerbots_sdk.v4_equity import PublicPlayer


def shove(raw, call, final):
    paid = final // 2 - call
    def entry(seat, action, amount):
        return dict(seat=seat, action=action, amount=amount, phase='preflop', is_timeout=False)
    return GameState(hole_cards=[Card.from_str(c) for c in ('Ah', 'Qh')], board=[],
        phase='preflop', pot=paid + raw, your_stack=call, your_seat=0, dealer_seat=0,
        opponent_stacks=[0], to_call=raw-paid, min_raise=2*raw-paid, max_raise=paid+call,
        valid_actions=['fold', 'call'], action_history=[
            entry(0, 'post_small_blind', 5), entry(1, 'post_big_blind', 10),
            entry(0, 'raise', paid), entry(1, 'raise', raw)])


@pytest.mark.parametrize('raw,call,final', [(8244, 838, 1976), (18694, 106, 1412)])
def test_covering_raise(raw, call, final, monkeypatch, caplog):
    state = shove(raw, call, final)
    v = observation(state, 10)
    assert call_price(v) == dict(raw_raise_to=raw, call=call, contested_pot=final,
                                 required_share=call/final)
    assert call_price(replace(v, pot=v.pot-1)) is None
    monkeypatch.setenv('ASHWING_AUDIT', '1')
    with caplog.at_level(logging.INFO):
        for name in ('Ashwing v3', 'Ashwing_V4'):
            bot = bot_for_strategy(name, seed=1)
            assert bot.decide(state).action in state.valid_actions
    assert f'"contested_pot": {final}' in caplog.text


@pytest.mark.parametrize('call,final,paid', [(3846, 13784, 0), (4093, 13084, 1000)])
def test_river_prices(call, final, paid):
    v = observation(shove(8244, 838, 1976), 10)
    v = replace(v, board=tuple((r, '♠️') for r in ('10','J','Q','K','A')),
                current_bet=paid, table_bet=paid+call, pot=final-call, stack=call,
                public_players=(), legal={**v.legal, 'call_amount': call})
    assert call_price(v)['required_share'] == pytest.approx(call/final)
    event, action = review(v, ('call', None))
    assert action == ('call', None)
    assert all(r['call_ev'] == pytest.approx(final/2-call) and r['raise_ev'] is None
               for r in event['ranges'])


def test_side_pot_excluded_dead_money_kept():
    v = observation(shove(8244, 838, 1976), 10)
    players = (PublicPlayer(0, 50, 50, 50), PublicPlayer(1, 0, 200, 200),
               PublicPlayer(2, 0, 200, 200), PublicPlayer(3, 90, 10, 10, folded=True))
    v = replace(v, public_players=players, stack=50, current_bet=50, table_bet=200,
                pot=460, legal={**v.legal, 'call_amount': 50})
    assert call_price(v)['contested_pot'] == 310


def test_raise_and_call_separate():
    rows = river_sweep([(SimpleNamespace(strength=.1), 1, 1),
                        (SimpleNamespace(strength=.9), 0, 1)],
                       dict(call=20, contested_pot=100), 40)
    assert len(rows) == 9
    assert rows[4]['call_ev'] == 30
    assert rows[4]['raise_ev'] == 10
    assert rows[0]['call_ev'] < rows[-1]['call_ev']


def test_paired_deal_and_single_attribution():
    args = (20261220, 0, load_strategy('Ashwing_V4'), ('Tight',))
    hand = play(*args, False)
    assert hand == play(*args, True)
    assert hand['pot'] == 20  # surplus from the raise was returned
    assert summarize([hand])['buckets'] == {'<20bb/raise': {'hands': 1, 'net': 10}}


@pytest.mark.parametrize('decision,expected,win_weight', [
    (('call', None), ('fold', None), .01),
    (('raise', 300), ('call', None), 10.),
])
def test_offline_switches_only_on_unanimous_ev(monkeypatch, decision, expected, win_weight):
    v = observation(shove(8244, 838, 1976), 10)
    v = replace(v, board=tuple((r, '♠️') for r in ('10','J','Q','K','A')),
                current_bet=0, table_bet=100, pot=300, stack=500,
                public_players=(), effective_raise_total=500,
                legal={**v.legal, 'call_amount': 100, 'raise': True,
                       'min_raise_total': 200, 'max_raise_total': 500})
    outcomes = [(SimpleNamespace(strength=.1), 1, win_weight),
                (SimpleNamespace(strength=.9), 0, 1.)]
    monkeypatch.setattr('decision_audit.evaluate_range', lambda *a, **kw: (None, None, outcomes))
    assert review(v, decision)[1] == expected


def test_multiway_unchanged_and_no_double_counting():
    from decision_audit import river_metrics
    v = observation(shove(8244, 838, 1976), 10)
    v = replace(v, stacks=((0, 838), (1, 0), (2, 100)), opponents=2,
                board=tuple((r, '♠️') for r in ('10','J','Q','K','A')))
    assert 'ranges' not in review(v, ('call', None))[0]
    rows = [dict(call_ev=20, raise_ev=30)]
    hand = dict(events=[dict(played=a, ranges=rows) for a in ('raise', 'call')])
    assert river_metrics([hand]) == {
        'raise': dict(count=1, low=30, high=30), 'call': dict(count=1, low=20, high=20)}


def test_holdout_split_pot_counterexample():
    # Record the observed downside without changing either policy to fit the deal.
    args = (20271262, 0, load_strategy('Ashwing_V4'), ('Bluff-heavy barreling',))
    base, trial = (play(*args, flag) for flag in (False, True))
    assert base['events'][-1]['played'] == 'call'
    assert trial['events'][-1]['played'] == 'fold'
    assert (base['net'], trial['net']) == (0, -144)
