from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import pandas as pd
import yfinance as yf

from .market_provider import MarketProvider


class LiveProvider(MarketProvider):
    """Live market-data provider backed by Yahoo Finance via yfinance.

    This gives the app a real-time feed now, while broker-specific adapters can be
    added later behind the same interface.
    """

    def _ticker(self, symbol: str) -> yf.Ticker:
        return yf.Ticker(symbol.upper())

    def get_underlying_price(self, symbol: str) -> float:
        ticker = self._ticker(symbol)

        try:
            fast_info = getattr(ticker, 'fast_info', None)
            if fast_info:
                last_price = fast_info.get('lastPrice') if isinstance(fast_info, dict) else getattr(fast_info, 'lastPrice', None)
                if last_price:
                  return float(last_price)
        except Exception:
            pass

        history = ticker.history(period='1d', interval='1m', auto_adjust=False)
        if not history.empty:
            return float(history['Close'].iloc[-1])

        raise RuntimeError(f'Unable to fetch live price for {symbol}')

    def get_intraday_candles(self, symbol: str, interval: str = '1m', limit: int = 100) -> List[Dict[str, Any]]:
        ticker = self._ticker(symbol)
        history = ticker.history(period='1d', interval=interval, auto_adjust=False, prepost=True)
        if history.empty:
            return []

        history = history.tail(limit)
        candles: List[Dict[str, Any]] = []
        for index, row in history.iterrows():
            ts = index.to_pydatetime()
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            candles.append(
                {
                    'ts': ts.isoformat(),
                    'open': float(row['Open']),
                    'high': float(row['High']),
                    'low': float(row['Low']),
                    'close': float(row['Close']),
                    'volume': float(row['Volume']) if pd.notna(row['Volume']) else 0,
                }
            )
        return candles

    def get_options_chain(self, symbol: str, expiries: List[str] = None) -> List[Dict[str, Any]]:
        ticker = self._ticker(symbol)
        available_expiries = list(getattr(ticker, 'options', []) or [])
        if not available_expiries:
            return []

        chosen_expiries = expiries or available_expiries[:3]
        chain: List[Dict[str, Any]] = []

        for expiry in chosen_expiries:
            if expiry not in available_expiries:
                continue

            option_chain = ticker.option_chain(expiry)
            for option_type, frame in (('call', option_chain.calls), ('put', option_chain.puts)):
                for row in frame.to_dict(orient='records'):
                    bid = row.get('bid')
                    ask = row.get('ask')
                    mid = None
                    if bid is not None and ask is not None:
                        mid = round((float(bid) + float(ask)) / 2.0, 2)
                    chain.append(
                        {
                            'expiry': expiry,
                            'strike': float(row.get('strike')),
                            'type': option_type,
                            'bid': float(bid) if bid is not None else None,
                            'ask': float(ask) if ask is not None else None,
                            'mid': mid,
                            'implied_volatility': float(row.get('impliedVolatility')) if row.get('impliedVolatility') is not None else None,
                            'open_interest': int(row.get('openInterest')) if row.get('openInterest') is not None else None,
                            'delta': float(row.get('delta')) if row.get('delta') is not None else None,
                        }
                    )

        return chain

    def get_fundamental_events(self, symbol: str) -> List[Dict[str, Any]]:
        ticker = self._ticker(symbol)
        events: List[Dict[str, Any]] = []

        try:
            news_items = getattr(ticker, 'news', []) or []
            for item in news_items[:3]:
                published = item.get('providerPublishTime')
                time_value = None
                if published:
                    time_value = datetime.fromtimestamp(int(published), tz=timezone.utc).isoformat()
                events.append(
                    {
                        'type': 'news',
                        'summary': item.get('title') or item.get('summary') or 'Market news item',
                        'time': time_value,
                        'sentiment_score': None,
                    }
                )
        except Exception:
            pass

        try:
            earnings_date = getattr(ticker, 'earnings_dates', None)
            if earnings_date is not None and not getattr(earnings_date, 'empty', True):
                next_row = earnings_date.iloc[0]
                events.append(
                    {
                        'type': 'earnings',
                        'summary': f"Next earnings: {next_row.name.date().isoformat() if hasattr(next_row.name, 'date') else str(next_row.name)}",
                        'time': datetime.now(tz=timezone.utc).isoformat(),
                        'sentiment_score': None,
                    }
                )
        except Exception:
            pass

        if not events:
            events.append(
                {
                    'type': 'info',
                    'summary': 'No live events returned by data source',
                    'time': datetime.now(tz=timezone.utc).isoformat(),
                    'sentiment_score': None,
                }
            )

        return events