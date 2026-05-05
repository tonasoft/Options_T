import os
from .connectors.mock_provider import MockProvider
from .connectors.live_provider import LiveProvider
from .connectors.webull_connector import WebullProvider
from .connectors.robinhood_connector import RobinhoodProvider

def get_provider(provider_name: str = None):
    provider = (provider_name or os.getenv('DATA_PROVIDER', 'live')).lower()
    if provider in ('mock', 'demo'):
        return MockProvider()
    if provider in ('live', 'yfinance'):
        return LiveProvider()
    if provider == 'webull':
        return WebullProvider()
    if provider == 'robinhood':
        return RobinhoodProvider()
    return LiveProvider()
