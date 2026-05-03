import numpy as np
import pandas as pd
from app.services.market_data import get_portfolio_history

RISK_FREE_RATE_ANNUAL = 0.065  # 6.5% — approx Indian 10yr bond yield
TRADING_DAYS = 252

SCENARIOS = {
    "2008_financial_crisis": {
        "label": "2008 Financial Crisis",
        "description": "Simulates the 2008 global financial crisis shock",
        "factor_shocks": {
            "market": -0.45,
            "technology": -0.50,
            "finance": -0.60,
            "energy": -0.45,
            "healthcare": -0.25,
            "consumer": -0.35,
            "industrials": -0.42,
            "unknown": -0.45,
        }
    },
    "covid_crash_2020": {
        "label": "COVID Crash 2020",
        "description": "Simulates the March 2020 pandemic shock",
        "factor_shocks": {
            "market": -0.34,
            "technology": -0.28,
            "finance": -0.40,
            "energy": -0.55,
            "healthcare": -0.15,
            "consumer": -0.38,
            "industrials": -0.40,
            "unknown": -0.34,
        }
    },
    "rate_hike_100bps": {
        "label": "Rate Hike +100bps",
        "description": "RBI/Fed hikes rates by 100 basis points",
        "factor_shocks": {
            "market": -0.08,
            "technology": -0.12,
            "finance": +0.03,
            "energy": -0.05,
            "healthcare": -0.06,
            "consumer": -0.09,
            "industrials": -0.07,
            "unknown": -0.08,
        }
    },
    "it_sector_crash": {
        "label": "IT Sector Crash -25%",
        "description": "Technology sector drops 25%",
        "factor_shocks": {
            "market": -0.10,
            "technology": -0.25,
            "finance": -0.05,
            "energy": -0.03,
            "healthcare": -0.02,
            "consumer": -0.04,
            "industrials": -0.04,
            "unknown": -0.08,
        }
    },
    "crude_oil_spike": {
        "label": "Crude Oil Spike +40%",
        "description": "Oil prices surge 40% due to supply shock",
        "factor_shocks": {
            "market": -0.06,
            "technology": -0.04,
            "finance": -0.05,
            "energy": +0.20,
            "healthcare": -0.02,
            "consumer": -0.10,
            "industrials": -0.08,
            "unknown": -0.05,
        }
    },
}


def compute_log_returns(prices_df: pd.DataFrame) -> pd.DataFrame:
    """Compute daily log returns from price DataFrame."""
    return np.log(prices_df / prices_df.shift(1)).dropna()


def compute_portfolio_returns(returns_df: pd.DataFrame, weights: np.ndarray) -> pd.Series:
    """Compute weighted portfolio daily returns."""
    return returns_df.dot(weights)


def compute_beta(portfolio_returns: pd.Series, market_returns: pd.Series) -> float:
    """Beta = Cov(portfolio, market) / Var(market)"""
    # Strip timezone info from both series before aligning
    portfolio_returns.index = pd.to_datetime(portfolio_returns.index).tz_localize(None).normalize()
    market_returns.index = pd.to_datetime(market_returns.index).tz_localize(None).normalize()
    
    aligned = pd.concat([portfolio_returns, market_returns], axis=1).dropna()
    if aligned.empty or len(aligned) < 30:
        return 1.0
    cov_matrix = np.cov(aligned.iloc[:, 0], aligned.iloc[:, 1])
    beta = cov_matrix[0][1] / cov_matrix[1][1]
    return round(float(beta), 4)


def compute_sharpe(portfolio_returns: pd.Series) -> float:
    """Sharpe = (Annualised return - Rf) / Annualised std dev"""
    if portfolio_returns.std() == 0:
        return 0.0
    annual_return = portfolio_returns.mean() * TRADING_DAYS
    annual_std = portfolio_returns.std() * np.sqrt(TRADING_DAYS)
    rf_daily = RISK_FREE_RATE_ANNUAL / TRADING_DAYS
    sharpe = (portfolio_returns.mean() - rf_daily) * TRADING_DAYS / annual_std
    return round(float(sharpe), 4)


def compute_sortino(portfolio_returns: pd.Series) -> float:
    """Sortino = (Annualised return - Rf) / Downside deviation"""
    downside = portfolio_returns[portfolio_returns < 0]
    if len(downside) == 0 or downside.std() == 0:
        return 0.0
    downside_std = downside.std() * np.sqrt(TRADING_DAYS)
    rf_daily = RISK_FREE_RATE_ANNUAL / TRADING_DAYS
    sortino = (portfolio_returns.mean() - rf_daily) * TRADING_DAYS / downside_std
    return round(float(sortino), 4)


def compute_historical_var(portfolio_returns: pd.Series, confidence: float = 0.95) -> float:
    """Historical VaR — sort returns, take the (1-confidence) percentile."""
    if portfolio_returns.empty:
        return 0.0
    var = np.percentile(portfolio_returns, (1 - confidence) * 100)
    return round(float(var), 6)


def compute_parametric_var(portfolio_returns: pd.Series, confidence: float = 0.95) -> float:
    """Parametric VaR — assumes normal distribution."""
    from scipy import stats
    if portfolio_returns.empty:
        return 0.0
    mean = portfolio_returns.mean()
    std = portfolio_returns.std()
    z = stats.norm.ppf(1 - confidence)
    var = mean + z * std
    return round(float(var), 6)


def compute_correlation_matrix(returns_df: pd.DataFrame) -> dict:
    """Correlation matrix as a dict for JSON serialisation."""
    corr = returns_df.corr().round(4)
    return {
        "tickers": list(corr.columns),
        "matrix": corr.values.tolist()
    }


def run_stress_test(holdings: list, scenario_key: str, total_portfolio_value: float) -> dict:
    """
    Apply factor shocks to each holding based on its sector.
    Returns projected portfolio value and per-holding impact.
    """
    if scenario_key not in SCENARIOS:
        return {}

    scenario = SCENARIOS[scenario_key]
    shocks = scenario["factor_shocks"]
    results = []
    total_stressed_value = 0.0

    for h in holdings:
        sector_key = h["sector"].lower() if h["sector"] else "unknown"
        # Map sector names to shock keys
        sector_map = {
            "technology": "technology", "information technology": "technology",
            "financials": "finance", "financial services": "finance", "finance": "finance",
            "energy": "energy", "health care": "healthcare", "healthcare": "healthcare",
            "consumer discretionary": "consumer", "consumer staples": "consumer",
            "industrials": "industrials", "materials": "industrials",
            "communication services": "technology", "utilities": "consumer",
            "real estate": "finance",
        }
        mapped = sector_map.get(sector_key, "unknown")
        shock = shocks.get(mapped, shocks["unknown"])

        stressed_price = h["current_price"] * (1 + shock)
        stressed_value = stressed_price * h["quantity"]
        original_value = h["market_value"]
        impact = stressed_value - original_value

        total_stressed_value += stressed_value
        results.append({
            "ticker": h["ticker"],
            "sector": h["sector"],
            "shock_pct": round(shock * 100, 1),
            "original_value": round(original_value, 2),
            "stressed_value": round(stressed_value, 2),
            "impact": round(impact, 2),
        })

    total_impact = total_stressed_value - total_portfolio_value
    return {
        "scenario_key": scenario_key,
        "scenario_label": scenario["label"],
        "scenario_description": scenario["description"],
        "original_value": round(total_portfolio_value, 2),
        "stressed_value": round(total_stressed_value, 2),
        "total_impact": round(total_impact, 2),
        "total_impact_pct": round((total_impact / total_portfolio_value * 100) if total_portfolio_value else 0, 2),
        "holdings_impact": results,
    }