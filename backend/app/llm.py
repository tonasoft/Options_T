import os
from typing import Optional, Dict, Any

from fastapi import HTTPException

try:
    import openai
except Exception:
    openai = None

OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')


def _ensure_openai_available():
    if openai is None:
        raise HTTPException(status_code=500, detail='openai package not installed')
    if not OPENAI_API_KEY:
        raise HTTPException(status_code=500, detail='OPENAI_API_KEY environment variable is not set')


def call_openai(message: str, model: Optional[str] = None, context: Optional[Dict[str, Any]] = None) -> str:
    """Call OpenAI ChatCompletion and return assistant text."""
    _ensure_openai_available()
    openai.api_key = OPENAI_API_KEY
    model = model or 'gpt-3.5-turbo'

    system_prompt = (
        "You are a concise, safety-first trading analyst. When asked for trade advice, "
        "always include an action (call/put/skip), a numeric confidence between 0-100, and a brief rationale. "
        "If you don't have enough data, say you cannot answer."
    )

    messages = [
        {"role": "system", "content": system_prompt}
    ]

    if context:
        messages.append({"role": "system", "content": f"Context:\n{context}"})

    messages.append({"role": "user", "content": message})

    resp = openai.ChatCompletion.create(
        model=model,
        messages=messages,
        temperature=0.2,
        max_tokens=600,
    )

    try:
        return resp.choices[0].message.content.strip()
    except Exception:
        raise HTTPException(status_code=500, detail='Invalid response from OpenAI')


def call_provider(provider: str, message: str, model: Optional[str] = None, context: Optional[Dict[str, Any]] = None) -> str:
    """Dispatch to a provider implementation. For now supports 'openai'."""
    provider = (provider or 'openai').lower()
    if provider in ('openai', 'gpt', 'openai.com'):
        return call_openai(message=message, model=model, context=context)
    if provider in ('anthropic', 'claude'):
        raise HTTPException(status_code=501, detail='Claude/Anthropic support not implemented yet — add ANTHROPIC_API_KEY later')
    raise HTTPException(status_code=400, detail=f'Unknown provider: {provider}')
