from abc import ABC, abstractmethod
from typing import List, Dict, Any

class MarketProvider(ABC):
    """Abstract interface for market data providers."""

    @abstractmethod
    def get_underlying_price(self, symbol: str) -> float:
        raise NotImplementedError()

    @abstractmethod
    def get_intraday_candles(self, symbol: str, interval: str = '1m', limit: int = 100) -> List[Dict[str, Any]]:
        raise NotImplementedError()

    @abstractmethod
    def get_options_chain(self, symbol: str, expiries: List[str] = None) -> List[Dict[str, Any]]:
        raise NotImplementedError()

    @abstractmethod
    def get_fundamental_events(self, symbol: str) -> List[Dict[str, Any]]:
        raise NotImplementedError()
