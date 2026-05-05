import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, Dict
from . import analysis
from .schemas import AnalyzeInput
from .provider_factory import get_provider
from . import llm

app = FastAPI(title="Option Trading Analyzer")

cors_origins = [origin.strip() for origin in os.getenv('CORS_ORIGINS', '*').split(',') if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'] if '*' in cors_origins else cors_origins,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


@app.post('/analyze')
async def analyze_endpoint(payload: AnalyzeInput):
    try:
        result = analysis.analyze(payload.dict())
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get('/health')
async def health():
    return {"status": "ok"}


@app.get('/provider-data')
async def provider_data(symbol: str = 'AAPL', provider: str = None):
    """Return a normalized snapshot from the configured data provider (mock/webull/robinhood)."""
    try:
        prov = get_provider(provider)
        price = prov.get_underlying_price(symbol)
        candles = prov.get_intraday_candles(symbol)
        chain = prov.get_options_chain(symbol)
        events = prov.get_fundamental_events(symbol)
        return {
            'timestamp': None,
            'market_state': 'pre-market',
            'symbol': symbol,
            'underlying_price': price,
            'prev_close': price,
            'pre_market_price_range': None,
            'pre_market_volume': None,
            'intraday_price_series': candles,
            'options_chain_snapshot': chain,
            'fundamental_events': events,
            'market_context': None,
            'account': None
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get('/morning-scan')
async def morning_scan(provider: str = None):
    """Run a pre-market scan on a small watchlist and return call/put/skip ideas."""
    try:
        prov = get_provider(provider)
        watchlist = ['AAPL', 'TSLA', 'SPY', 'NVDA', 'AMD', 'META']
        scan_inputs = {}

        for symbol in watchlist:
            price = prov.get_underlying_price(symbol)
            candles = prov.get_intraday_candles(symbol)
            chain = prov.get_options_chain(symbol)
            events = prov.get_fundamental_events(symbol)
            scan_inputs[symbol] = {
                'timestamp': None,
                'market_state': 'pre-market',
                'symbol': symbol,
                'underlying_price': price,
                'prev_close': price * 0.99,
                'pre_market_price_range': None,
                'pre_market_volume': None,
                'intraday_price_series': candles,
                'options_chain_snapshot': chain,
                'fundamental_events': events,
                'market_context': None,
                'account': {'capital': 100000}
            }

        return analysis.morning_scan(scan_inputs)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class AssistantRequest(BaseModel):
    message: str
    provider: str = 'openai'
    model: str = None
    symbol: str = None


@app.post('/assistant')
async def assistant(req: AssistantRequest):
    """Simple assistant endpoint. Pass `provider` to switch (openai or claude later).
    Optionally include `symbol` to attach provider market context."""
    try:
        context = None
        if req.symbol:
            prov = get_provider()
            price = prov.get_underlying_price(req.symbol)
            candles = prov.get_intraday_candles(req.symbol)
            context = {
                'symbol': req.symbol,
                'underlying_price': price,
                'intraday_price_series': candles
            }

        reply = llm.call_provider(provider=req.provider, message=req.message, model=req.model, context=context)
        return {'reply': reply}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
