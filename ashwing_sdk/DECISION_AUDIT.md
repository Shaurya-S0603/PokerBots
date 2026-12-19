# Ashwing decision audit

The production strategy is unchanged. Set `ASHWING_AUDIT=1` on the Chipzen
entry point to log public decision data at INFO when facing a price. No hole
cards or future actions are logged. A null price signals missing or inconsistent
accounting. A raw raise-to is the highest street commitment, including blinds.
The required share is the incremental call divided by the pot the player can
contest after calling. In multiway pots this is an aggregate payout share,
not a single probability of winning every tier.

## Repeat the offline check

Run from `ashwing_sdk` with pytest and requirements-chipzen.txt installed.
Choose fresh log paths, as the runner refuses to overwrite earlier experiments.

```sh
python -m pytest -q
python tests/chipzen_conformance.py 'Ashwing v3' Ashwing_V4
python decision_audit.py --bot 'Ashwing v3' --pairs 64 --log v3.jsonl
python decision_audit.py --pairs 64 --log v4.jsonl
python decision_audit.py --holdout --pairs 256 --log holdout.jsonl
```

Each seed starts a fresh 100 BB hand (5/10 blinds) with no opponent history.
Play both heads-up seats or rotate all three seats. Baseline and candidate
use identical deck and per-seat RNG seeds. The development split starts at
20261220. Holdout uses different opponent policies and seeds starting at
20271220. JSONL records both trajectories. Street numbers are board lengths.
The summary groups net chips by final contested pot after refunds and the
hero's last action, once per hand. This is descriptive attribution. An earlier
decision may have caused the loss. Heads-up intervals resample paired seed
totals. Identical policies on observed hands give a degenerate interval and
cannot establish equivalence on unseen hands.

## River model and limits

Only heads-up calls and raises facing a bet are reviewed. Enumerate legal
opponent holdings using the public line. Vary relative weights on bluffs
and weaker value independently by 0.5x, 1x and 1.5x. Use holding strength
0.5 as the split among hands hero beats. The raise model assumes opponents
continue at strength 0.65 or higher and otherwise fold. It omits reraises.
A subsequent call gets a separate evaluation when encountered. The candidate
folds a call only if all nine EVs are negative. It replaces a raise with
a call only when the call is nonnegative and better in all nine scenarios.
These are experimental assumptions. The reported low and high EVs are
scenario means in chips, not statistical confidence bounds.

The four 20 December fixtures reconstruct prices from the research report.
The synthetic cards and commitments do not reproduce the original strategy
decisions. The second all-in tests the reported InfernalMonarch price through
the shared adapter. The archived Monarch import requires a missing
`archives/monarch/training/competition-policy.json`. No substitute profile
was used. These simulations do not measure historical Chipzen net chips
or tournament placements.

## Results against d63e699

The original 58 SDK tests passed. With the audit suite, 69 tests passed,
along with four Chipzen conformance checks each for V3 and V4.

Both V3 and V4 had 448 matched comparisons per version on the development
split (128 per heads-up opponent and 192 three-handed). Neither changed
an action. The same deals were used across versions. Three-handed pots of
at least 100 BB produced one final call losing 1,000 chips and two final
raises gaining 2,613 chips combined per version. Three hands are insufficient
to infer a sizing or calling leak.

In V4 holdout seed 20271262, seat 0 against Bluff-heavy barreling, the
baseline called 201 into a final 690-chip pot and split it. The candidate
folded and lost the 144 already committed. That case is preserved in the
tests. Keep these seeds as regression data and use fresh opponents and seeds
for any future tuning or promotion decision.

| V4 holdout | Matched hands | Changed | Candidate minus baseline (BB/100) | Paired bootstrap 95% interval |
|---|---:|---:|---:|---:|
| Frequent overbetting | 512 | 0 | 0 | [0, 0] |
| Bluff-heavy barreling | 512 | 1 | -2.81 | [-8.44, 0] |

The baseline faced a price and chose 104 calls and 17 raises on the river.
A single switch drove the entire observed difference. There is no repeatable
gain to justify changing the deployed policy.
