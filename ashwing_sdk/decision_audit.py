"""Offline, paired river experiment. Run from ashwing_sdk. No policy registration."""
import argparse
from collections import defaultdict
import json
from random import Random

from arena import BotArena, apply_decision, observe
from baseline_v4 import BASELINES
from benchmark import _interval
from poker_engine import start_game
from pokerbots_sdk import load_strategy
from pokerbots_sdk.ashwing_v4 import canonical
from pokerbots_sdk.betting_line import evaluate_range
from pokerbots_sdk.call_price import call_price
from river_experiment import opponent_policy

FIELDS = {**BASELINES, **{name: opponent_policy(name) for name in (
    "Frequent overbetting", "Bluff-heavy barreling")}}


def river_sweep(outcomes, price, extra):
    """Chip EV vs folding. Assume an effective raise is called or folded to."""
    pot, call = price['contested_pot'], price['call']
    rows = []
    for bluff in (.5, 1., 1.5):
        for weaker in (.5, 1., 1.5):
            total = call_ev = raise_ev = 0.
            for hand, share, weight in outcomes:
                if share == 1:
                    weight *= bluff if hand.strength < .5 else weaker
                ev = share * pot - call
                total += weight
                call_ev += weight * ev
                # Only stronger holdings continue against the extra investment.
                response = ev + extra * (2 * share - 1) if hand.strength >= .65 else pot - call
                raise_ev += weight * response
            rows.append(dict(bluff=bluff, weaker=weaker, call_ev=call_ev / total,
                             raise_ev=raise_ev / total if extra else None))
    return rows


def review(view, decision):
    action, target = canonical(view, decision)
    price = call_price(view)
    event = dict(action=action, target=target, price=price, street=len(view.board))
    if (len(view.stacks) != 2 or len(view.board) != 5 or not price
            or action not in ('call', 'raise')):
        return event, decision
    extra = max(0, min(target or 0, view.effective_raise_total) - view.table_bet)
    outcomes = evaluate_range(view, Random(0), 1, polarize_turn=True)[2]
    rows = event['ranges'] = river_sweep(outcomes, price, extra)
    if action == 'call' and view.legal['fold'] and max(r['call_ev'] for r in rows) < 0:
        return event, ('fold', None)
    if (extra and view.legal['call'] and
            all(r['call_ev'] >= 0 and r['call_ev'] > r['raise_ev'] for r in rows)):
        return event, ('call', None)
    return event, decision


def play(seed, seat, policy, field, candidate):
    n = len(field) + 1
    arena = BotArena(seed, ['hero'] * n)
    game = start_game(n, 1000, 5, 10, deck_rng=arena.deck_rng)
    others = iter(field)
    strategies = [policy if i == seat else FIELDS[next(others)] for i in range(n)]
    events = []
    for _ in range(500):
        if game.hand_over:
            pot = sum(p['amount'] for p in game.pot_results)
            if sum(p.stack for p in game.players) != n * 1000:
                raise RuntimeError('chip conservation failed')
            return dict(seed=seed, seat=seat, pot=pot, events=events,
                        net=game.players[seat].stack - 1000)
        i = game.current_player
        player = game.players[i]
        view = observe(game, player)
        decision = strategies[i](view, arena.bot_rngs[i])
        if i == seat:
            event, proposed = review(view, decision)
            if candidate:
                decision = proposed
            event['played'] = canonical(view, decision)[0]
            events.append(event)
        if not apply_decision(game, player, view, *decision)[1]:
            raise RuntimeError(game.last_error)
    raise RuntimeError('hand did not terminate')


def river_metrics(hands):
    """Mean modeled EV per decision, in chips. Never add sequential decisions."""
    by_action = defaultdict(list)
    for hand in hands:
        for event in hand['events']:
            if 'ranges' in event:
                by_action[event['played']].append(event['ranges'])
    result = {}
    for action, samples in by_action.items():
        if action == 'fold':
            result[action] = dict(count=len(samples), ev=0.)
            continue
        means = [sum(row[action + '_ev'] for row in scenario) / len(samples)
                 for scenario in zip(*samples, strict=True)]
        result[action] = dict(count=len(samples), low=min(means), high=max(means))
    return result


def summarize(hands):
    buckets = defaultdict(lambda: dict(hands=0, net=0))
    for hand in hands:
        size = '<20bb' if hand['pot'] < 200 else '20-99bb' if hand['pot'] < 1000 else '100bb+'
        last = hand['events'][-1]['played'] if hand['events'] else 'none'
        row = buckets[size + '/' + last]
        row['hands'] += 1
        row['net'] += hand['net']
    return dict(hands=len(hands), net=sum(h['net'] for h in hands),
                buckets=buckets, river=river_metrics(hands))


def compare(policy, field, start, count, log):
    baseline, candidate, differences = [], [], []
    for seed in range(start, start + count):
        delta = 0
        for seat in range(len(field) + 1):
            a, b = [play(seed, seat, policy, field, flag) for flag in (False, True)]
            baseline.append(a)
            candidate.append(b)
            delta += b['net'] - a['net']
            print(json.dumps(dict(field=field, baseline=a, candidate=b)), file=log)
        differences.append(delta)
    result = dict(field=field, start=start, seeds=count, baseline=summarize(baseline), candidate=summarize(candidate),
                  changed=sum(a['events'] != b['events'] for a, b in zip(baseline, candidate)))
    if len(field) == 1:
        result.update(delta_bb100=10 * sum(differences) / len(baseline),
                      paired_ci95=_interval(differences, 10, 2000, start))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bot', default='Ashwing_V4')
    parser.add_argument('--start', type=int, default=None)
    parser.add_argument('--pairs', type=int, default=32)
    parser.add_argument("--holdout", action="store_true")
    parser.add_argument('--log', required=True)
    args = parser.parse_args()
    if args.start is None:
        args.start = 20271220 if args.holdout else 20261220
    if args.pairs < 2:
        parser.error('use at least two seeds')
    with open(args.log, 'x') as log:
        fields = [("Frequent overbetting",), ("Bluff-heavy barreling",)] if args.holdout else [
            ("Tight",), ("Loose-Aggressive",), ("Tight", "Calling Station")]
        for field in fields:
            report = compare(load_strategy(args.bot), field, args.start, args.pairs, log)
            print(json.dumps(dict(bot=args.bot, **report)))
