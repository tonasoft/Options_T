import pandas as pd
import numpy as np
from typing import Dict, Any, Optional


def sma(series: pd.Series, window: int) -> pd.Series:
    return series.rolling(window=window, min_periods=1).mean()


def rsi(series: pd.Series, window: int = 14) -> pd.Series:
    delta = series.diff()
    up = delta.clip(lower=0)
    down = -1 * delta.clip(upper=0)
    ma_up = up.rolling(window=window, min_periods=1).mean()
    ma_down = down.rolling(window=window, min_periods=1).mean()
    rs = ma_up / (ma_down.replace(0, np.nan))
    rsi = 100 - (100 / (1 + rs))
    return rsi.fillna(50)


def vwap(df: pd.DataFrame) -> float:
    pv = (df['close'] * df['volume']).sum()
    v = df['volume'].sum()
    return pv / v if v > 0 else df['close'].iloc[-1]


def atr(df: pd.DataFrame, window: int = 14) -> float:
    high = df['high']
    low = df['low']
    close = df['close']
    prev_close = close.shift(1).fillna(close.iloc[0])
    tr = pd.concat([high - low, (high - prev_close).abs(), (low - prev_close).abs()], axis=1).max(axis=1)
    return tr.rolling(window=window, min_periods=1).mean().iloc[-1]


def ema(series: pd.Series, span: int) -> pd.Series:
    return series.ewm(span=span, adjust=False).mean()


def macd(series: pd.Series):
    ema12 = ema(series, 12)
    ema26 = ema(series, 26)
    macd_line = ema12 - ema26
    signal = macd_line.ewm(span=9, adjust=False).mean()
    hist = macd_line - signal
    return macd_line.iloc[-1], signal.iloc[-1], hist.iloc[-1]


def analyze(input_data: Dict[str, Any]) -> Dict[str, Any]:
    sym = input_data.get('symbol')
    price = float(input_data.get('underlying_price'))
    prev_close = float(input_data.get('prev_close', price))

    candles = input_data.get('intraday_price_series') or []
    df = pd.DataFrame(candles)
    if df.empty:
        # fallback single point
        df = pd.DataFrame([{
            'ts': input_data.get('timestamp'),
            'open': price,
            'high': price,
            'low': price,
            'close': price,
            'volume': input_data.get('pre_market_volume') or 1
        }])

    close = df['close']
    sma9 = sma(close, 9).iloc[-1]
    sma20 = sma(close, 20).iloc[-1]
    curr_rsi = rsi(close).iloc[-1]
    curr_vwap = vwap(df)
    curr_atr = atr(df)
    macd_line, macd_signal, macd_hist = macd(close)

    gap_pct = (price - prev_close) / prev_close * 100 if prev_close != 0 else 0.0

    drivers_tech = []
    if price > sma9:
        drivers_tech.append('price > SMA9')
    else:
        drivers_tech.append('price <= SMA9')
    drivers_tech.append(f'RSI={curr_rsi:.1f}')
    drivers_tech.append(f'VWAP={curr_vwap:.2f}')
    drivers_tech.append(f'ATR={curr_atr:.2f}')
    drivers_tech.append(f'MACD_hist={macd_hist:.4f}')

    drivers_fund = []
    fevents = input_data.get('fundamental_events') or []
    for e in (fevents[:3]):
        drivers_fund.append(f"{e.get('type')}:{e.get('summary')[:60]}")

    # Simple decision rules
    recommendation = 'NO_TRADE'
    confidence = 40
    strike = None
    expiry = None
    option_metrics = None
    notes = ''

    if gap_pct > 0.8 and price > sma9 and curr_rsi < 75:
        recommendation = 'LONG_CALL'
        confidence = 70
    elif gap_pct < -0.8 and price < sma9 and curr_rsi > 25:
        recommendation = 'LONG_PUT'
        confidence = 70
    else:
        # small momentum edge: check breakout above sma20 with volume
        if price > sma20 and price > curr_vwap:
            recommendation = 'LONG_CALL'
            confidence = 55
        elif price < sma20 and price < curr_vwap:
            recommendation = 'LONG_PUT'
            confidence = 55

    # Position sizing heuristic
    capital = (input_data.get('account') or {}).get('capital') if input_data.get('account') else None
    pos_pct = 1.0
    if capital:
        pos_pct = min(5.0, max(0.5, 10000.0 / float(capital)))

    # Option metrics pick a dummy ATM-like option if chain provided
    chain = input_data.get('options_chain_snapshot') or []
    if chain:
        # pick closest strike to underlying
        try:
            strikes = [(abs(o['strike'] - price), o) for o in chain]
            strikes.sort(key=lambda x: x[0])
            chosen = strikes[0][1]
            strike = float(chosen['strike'])
            expiry = chosen.get('expiry')
            option_metrics = {
                'mid': chosen.get('mid'),
                'bid': chosen.get('bid'),
                'ask': chosen.get('ask'),
                'iv': chosen.get('implied_volatility'),
                'oi': chosen.get('open_interest'),
                'delta': chosen.get('delta')
            }
            # compute IV rank approx for this expiry
            try:
                ivs = [o.get('implied_volatility') for o in chain if o.get('expiry') == expiry and o.get('implied_volatility') is not None]
                if ivs:
                    ivmin = min(ivs)
                    ivmax = max(ivs)
                    iv = chosen.get('implied_volatility')
                    ivrank = round((iv - ivmin) / (ivmax - ivmin) * 100, 1) if ivmax>ivmin else None
                    option_metrics['iv_rank'] = ivrank
            except Exception:
                pass
        except Exception:
            pass

    # Build output
    out = {
        'timestamp': input_data.get('timestamp'),
        'symbol': sym,
        'market_state': input_data.get('market_state'),
        'recommendation': recommendation,
        'confidence': int(confidence),
        'strike': strike,
        'expiry': expiry,
        'option_price_entry': {'limit': option_metrics['mid'] if option_metrics and option_metrics.get('mid') else None, 'acceptable_max': None} if option_metrics else None,
        'underlying_entry': {'limit': price, 'acceptable_slippage_pct': 0.5},
        'position_size_pct_of_capital': pos_pct,
        'stop_loss': {'type': 'underlying_price', 'value': round(prev_close * 0.98, 2)},
        'take_profit': {'type': 'underlying_price', 'value': round(price * 1.03 if recommendation=='LONG_CALL' else price * 0.97, 2)},
        'time_horizon_minutes': 60 if input_data.get('market_state')=='open' else 240,
        'rationale': {'technical': drivers_tech, 'fundamental': drivers_fund},
        'option_metrics': option_metrics,
        'notes': notes
    }

    return out


def score_signal(result: Dict[str, Any]) -> Dict[str, Any]:
    recommendation = result.get('recommendation', 'NO_TRADE')
    confidence = int(result.get('confidence') or 0)
    if recommendation == 'LONG_CALL':
        direction = 'CALL'
    elif recommendation == 'LONG_PUT':
        direction = 'PUT'
    else:
        direction = 'SKIP'

    if recommendation == 'NO_TRADE':
        score = max(0, confidence - 10)
    else:
        score = min(100, confidence + (10 if confidence >= 65 else 0))

    return {
        'direction': direction,
        'score': score,
        'confidence': confidence,
        'recommendation': recommendation,
        'entry': result.get('option_price_entry', {}).get('limit') if result.get('option_price_entry') else None,
        'expiry': result.get('expiry'),
        'strike': result.get('strike'),
        'reason': (result.get('rationale', {}).get('technical', []) + result.get('rationale', {}).get('fundamental', []))[:3],
        'symbol': result.get('symbol')
    }


def morning_scan(scan_inputs: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    scored = []
    for symbol, payload in scan_inputs.items():
        result = analyze(payload)
        scored.append(score_signal(result))

    scored.sort(key=lambda item: (item['score'], item['confidence']), reverse=True)

    bullish = [item for item in scored if item['direction'] == 'CALL']
    bearish = [item for item in scored if item['direction'] == 'PUT']
    skip = [item for item in scored if item['direction'] == 'SKIP']

    top_pick = scored[0] if scored else None

    return {
        'session': 'pre-market',
        'top_pick': top_pick,
        'bullish': bullish[:3],
        'bearish': bearish[:3],
        'skip': skip[:3],
        'symbols': scored,
        'summary': {
            'bullish_count': len(bullish),
            'bearish_count': len(bearish),
            'skip_count': len(skip)
        }
    }
