import random
from typing import List, Dict, Any
from .market_provider import MarketProvider
from datetime import datetime, timedelta

class MockProvider(MarketProvider):
    def __init__(self):
        pass

    def get_underlying_price(self, symbol: str) -> float:
        base = {
            'AAPL': 170.25,
            'TSLA': 175.0,
            'SPY': 420.0
        }
        return base.get(symbol.upper(), 100.0)

    def get_intraday_candles(self, symbol: str, interval: str = '1m', limit: int = 30) -> List[Dict[str, Any]]:
        now = datetime.utcnow()
        price = self.get_underlying_price(symbol)
        candles = []
        for i in range(limit):
            ts = (now - timedelta(minutes=(limit-i))).isoformat() + 'Z'
            o = price + random.uniform(-0.5,0.5)
            c = o + random.uniform(-0.3,0.3)
            h = max(o,c) + random.uniform(0,0.2)
            l = min(o,c) - random.uniform(0,0.2)
            v = random.randint(1000,5000)
            candles.append({'ts': ts, 'open': round(o,2), 'high': round(h,2), 'low': round(l,2), 'close': round(c,2), 'volume': v})
        return candles

    def get_options_chain(self, symbol: str, expiries: List[str] = None) -> List[Dict[str, Any]]:
        price = self.get_underlying_price(symbol)
        strikes = [round(price + i, 2) for i in range(-3,4)]
        expiries = expiries or [(datetime.utcnow() + timedelta(days=d)).date().isoformat() for d in (7,14,30)]
        chain = []
        for exp in expiries:
            for s in strikes:
                mid = round(max(0.1, abs(price - s) * 0.5 + random.uniform(0,0.5)), 2)
                bid = round(max(0.01, mid - 0.05), 2)
                ask = round(mid + 0.05, 2)
                iv = round(random.uniform(0.2, 0.6), 3)
                oi = random.randint(10,500)
                delta = round(random.uniform(-0.6,0.6), 2)
                chain.append({'expiry': exp, 'strike': s, 'type': 'call' if s>=price else 'put', 'bid': bid, 'ask': ask, 'mid': mid, 'implied_volatility': iv, 'open_interest': oi, 'delta': delta})
        return chain

    def get_fundamental_events(self, symbol: str) -> List[Dict[str, Any]]:
        now = datetime.utcnow().isoformat() + 'Z'
        return [{'type':'earnings','summary':'Earnings in 3 days','time':now,'sentiment_score':0.0}]
