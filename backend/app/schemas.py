from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class Candle(BaseModel):
    ts: str
    open: float
    high: float
    low: float
    close: float
    volume: float

class OptionSnapshot(BaseModel):
    expiry: str
    strike: float
    type: str
    bid: Optional[float]
    ask: Optional[float]
    mid: Optional[float]
    implied_volatility: Optional[float]
    open_interest: Optional[int]
    delta: Optional[float]

class FundamentalEvent(BaseModel):
    type: str
    summary: str
    time: Optional[str]
    sentiment_score: Optional[float]

class MarketContext(BaseModel):
    SPX_futures_change_pct: Optional[float]
    VIX: Optional[float]
    sector_performance: Optional[Dict[str,float]]

class Account(BaseModel):
    capital: Optional[float]

class AnalyzeInput(BaseModel):
    timestamp: str
    market_state: str
    symbol: str
    underlying_price: float
    prev_close: float
    pre_market_price_range: Optional[Dict[str, float]] = None
    pre_market_volume: Optional[float] = None
    intraday_price_series: Optional[List[Candle]] = None
    options_chain_snapshot: Optional[List[OptionSnapshot]] = None
    fundamental_events: Optional[List[FundamentalEvent]] = None
    market_context: Optional[MarketContext] = None
    account: Optional[Account] = None

class OptionMetrics(BaseModel):
    mid: Optional[float]
    bid: Optional[float]
    ask: Optional[float]
    iv: Optional[float]
    oi: Optional[int]
    delta: Optional[float]

class AnalyzeOutput(BaseModel):
    timestamp: str
    symbol: str
    market_state: str
    recommendation: str
    confidence: int
    strike: Optional[float]
    expiry: Optional[str]
    option_price_entry: Optional[Dict[str, float]]
    underlying_entry: Optional[Dict[str, float]]
    position_size_pct_of_capital: Optional[float]
    stop_loss: Optional[Dict[str, Any]]
    take_profit: Optional[Dict[str, Any]]
    time_horizon_minutes: Optional[int]
    rationale: Dict[str, List[str]]
    option_metrics: Optional[OptionMetrics]
    notes: Optional[str]
