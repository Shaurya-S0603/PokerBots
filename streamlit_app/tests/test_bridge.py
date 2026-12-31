from ui.live_table import snapshot, validate

def test_payload_redacts_private_opponent_and_omits_engine_history():
    seat = dict(stack=100, total_bet=5, folded=False, in_hand=True)
    state = dict(players=[dict(seat,player_id=1,hole_cards=[["K","♣"]]),
                          dict(seat,player_id=2,hole_cards=[["A","♥"]])],
                 history=['private'], board=[],hand_number=1,pot=10,dealer=1,
                 current_player=1,hand_over=False)
    data = snapshot(state,{1:'Human',2:'Bot'},(1,1,1,0),{},30,'',False)
    assert data['players'][0]['cards']==[['K','♣']]
    assert not data['players'][1]['cards']
    assert 'history' not in data

def test_reject_old_or_illegal_actions():
    legal={'raise':True,'fold':True,'min_raise_total':20,'max_raise_total':150}
    assert validate(dict(move='fold',token='old'),'new',legal,10) is None
    for move in ('call','check','all_in','unknown',[]):
        assert validate(dict(move=move,token='new'),'new',legal,10) is None
    for t in (True,19,151,22.7,'30',None):
        assert validate(dict(move='raise',token='new',total=t),'new',legal,10) is None
    assert validate(dict(move='raise',token='new',total=40),'new',legal,10)==('raise',30)
    assert validate(dict(move='fold',token='new'),'new',legal,10)==('fold',None)
