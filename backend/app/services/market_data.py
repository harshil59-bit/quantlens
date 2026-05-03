import yfinance as yf
from typing import Dict, Any
import pandas as pd


NSE_SUFFIX_NEEDED = True  # Auto-try .NS for Indian stocks


def _try_ticker(ticker: str):
    """Try ticker as-is, then with .NS suffix for Indian stocks."""
    stock = yf.Ticker(ticker)
    info = stock.info
    if info.get("regularMarketPrice") or info.get("currentPrice"):
        return stock
    # Try with .NS
    stock_ns = yf.Ticker(ticker + ".NS")
    info_ns = stock_ns.info
    if info_ns.get("regularMarketPrice") or info_ns.get("currentPrice"):
        return stock_ns
    return stock  # return original as fallback


def get_current_price(ticker: str) -> float:
    try:
        for t in [ticker, ticker + ".NS"]:
            stock = yf.Ticker(t)
            data = stock.history(period="2d")
            if not data.empty:
                return float(data["Close"].iloc[-1])
        return 0.0
    except Exception:
        return 0.0


def get_company_info(ticker: str) -> Dict[str, Any]:
    try:
        for t in [ticker, ticker + ".NS"]:
            stock = yf.Ticker(t)
            info = stock.info
            if info.get("longName"):
                return {
                    "name": info.get("longName", ticker),
                    "sector": info.get("sector", "Unknown"),
                    "industry": info.get("industry", "Unknown"),
                    "market_cap": info.get("marketCap", 0),
                }
        return {"name": ticker, "sector": "Unknown"}
    except Exception:
        return {"name": ticker, "sector": "Unknown"}


def get_historical_prices(ticker: str, period: str = "1y") -> pd.DataFrame:
    try:
        # If ticker already has .NS suffix, don't try adding it again
        tickers_to_try = [ticker]
        if not ticker.endswith(".NS") and not ticker.startswith("^"):
            tickers_to_try.append(ticker + ".NS")
        
        for t in tickers_to_try:
            stock = yf.Ticker(t)
            df = stock.history(period=period)
            if not df.empty and len(df) >= 30:
                df = df[["Close"]].rename(columns={"Close": ticker})
                return df
        return pd.DataFrame()
    except Exception:
        return pd.DataFrame()


def get_portfolio_history(tickers: list, period: str = "1y") -> pd.DataFrame:
    frames = []
    for ticker in tickers:
        df = get_historical_prices(ticker, period)
        if not df.empty:
            # Strip timezone info and normalize to date only so US + Indian stocks align
            df.index = pd.to_datetime(df.index).tz_localize(None).normalize()
            df = df.groupby(df.index).last()  # keep last entry if duplicate dates
            frames.append(df)
    if not frames:
        return pd.DataFrame()
    combined = pd.concat(frames, axis=1, sort=True)
    # Forward fill max 3 days to bridge holiday gaps between markets
    combined = combined.ffill(limit=3)
    combined = combined.dropna()
    return combined