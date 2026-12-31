"""Only public fields and the human's authorised cards cross the frame boundary."""
def snapshot(state, names, turn, legal, seconds, speech, reduced, viewer=1, local=False):
    seats = []
    for p in state['players']:
        i = p['player_id']
        cards = p['hole_cards'] if i == viewer or state['hand_over'] else []
        seats.append(dict(id=i, name=names[i], chips=p['stack'], spent=p['total_bet'],
                          out=p['folded'] or not p['in_hand'], cards=cards))
    if local:
        anchor = viewer or state["current_player"]
        index = next((j for j,p in enumerate(seats) if p['id'] == anchor), 0)
        seats = seats[index:] + seats[:index]
    return dict(local=local, viewer=viewer, token=str(turn), hand=state['hand_number'], players=seats,
                board=state['board'], pot=state['pot'], dealer=state['dealer'],
                active=None if state['hand_over'] else state['current_player'],
                legal=legal, seconds=seconds, speech=speech, reduced=reduced)


def validate(event, token, legal, committed):
    if not isinstance(event, dict) or event.get('token') != token:
        return
    move = event.get('move')
    if move not in ('fold','call','check','raise','all_in') or not legal.get(move):
        return
    if move != 'raise':
        return move, None
    total = event.get('total')
    high = legal['max_raise_total']
    if type(total) is int and min(high, legal['min_raise_total']) <= total <= high:
        return move, total - committed
