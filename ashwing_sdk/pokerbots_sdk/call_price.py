"""Public chip accounting, independent of strategy and showdown information."""


def call_price(view):
    call = view.legal["call_amount"]
    if not call:
        return None
    raw = view.table_bet
    players = view.public_players
    if players:
        hero = next((p for p in players if p.player_id == view.player_id), None)
        if (hero is None or sum(p.total_bet for p in players) != view.pot
                or hero.current_bet != view.current_bet):
            return None
        raw = max(p.current_bet for p in players)
        if min(raw - hero.current_bet, view.stack) != call:
            return None
        cap = hero.total_bet + call
        contested = call + sum(min(p.total_bet, cap) for p in players)
    elif len(view.stacks) == 2:
        contested = view.pot + call - max(0, raw - view.current_bet - call)
    else:
        return None
    return dict(raw_raise_to=raw, call=call, contested_pot=contested,
                required_share=call / contested)
