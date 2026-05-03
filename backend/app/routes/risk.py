from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.portfolio import Portfolio, Holding
from app.models.user import User
from app.routes.auth import get_current_user
from app.services.market_data import get_portfolio_history, get_current_price
from app.services.risk_engine import (
    compute_log_returns, compute_portfolio_returns, compute_beta,
    compute_sharpe, compute_sortino, compute_historical_var,
    compute_parametric_var, compute_correlation_matrix,
    run_stress_test, SCENARIOS
)
import numpy as np
import pandas as pd

router = APIRouter(prefix="/risk", tags=["risk"])

MARKET_BENCHMARK = "^GSPC"  # S&P 500 — change to "^NSEI" for Nifty 50


@router.get("/{portfolio_id}")
def get_risk_metrics(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    portfolio = db.query(Portfolio).filter(
        Portfolio.id == portfolio_id,
        Portfolio.owner_id == current_user.id
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio_id).all()
    if len(holdings) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 holdings for risk analysis")

    # Build holdings data with current prices
    holdings_data = []
    for h in holdings:
        price = get_current_price(h.ticker)
        holdings_data.append({
            "ticker": h.ticker,
            "sector": h.sector or "Unknown",
            "quantity": h.quantity,
            "avg_buy_price": h.avg_buy_price,
            "current_price": price,
            "market_value": price * h.quantity,
        })

    tickers = [h["ticker"] for h in holdings_data]
    total_value = sum(h["market_value"] for h in holdings_data)

    if total_value == 0:
        raise HTTPException(status_code=400, detail="Portfolio has zero value — check ticker symbols")

    # Fetch historical prices
    prices_df = get_portfolio_history(tickers, period="1y")
    if prices_df.empty or len(prices_df) < 30:
        raise HTTPException(status_code=400, detail="Insufficient historical data")

    # Compute log returns
    returns_df = compute_log_returns(prices_df)

    # Weights based on current market value
    weights = np.array([h["market_value"] for h in holdings_data])
    # Only use tickers that have data
    available_tickers = list(returns_df.columns)
    weights_filtered = []
    for t in available_tickers:
        for h in holdings_data:
            if h["ticker"] == t:
                weights_filtered.append(h["market_value"])
                break
    weights_arr = np.array(weights_filtered)
    weights_arr = weights_arr / weights_arr.sum()

    portfolio_returns = compute_portfolio_returns(returns_df[available_tickers], weights_arr)

    # Market benchmark returns
    from app.services.market_data import get_historical_prices
    market_prices = get_historical_prices(MARKET_BENCHMARK, period="1y")
    if market_prices.empty:
        market_prices = get_historical_prices("^NSEI", period="1y")

    beta = 1.0
    if not market_prices.empty:
        market_returns = compute_log_returns(market_prices).iloc[:, 0]
        beta = compute_beta(portfolio_returns, market_returns)

    sharpe = compute_sharpe(portfolio_returns)
    sortino = compute_sortino(portfolio_returns)

    hist_var_95 = compute_historical_var(portfolio_returns, 0.95)
    hist_var_99 = compute_historical_var(portfolio_returns, 0.99)
    param_var_95 = compute_parametric_var(portfolio_returns, 0.95)
    param_var_99 = compute_parametric_var(portfolio_returns, 0.99)

    correlation = compute_correlation_matrix(returns_df[available_tickers])

    # Annualised return
    annual_return = round(float(portfolio_returns.mean() * 252 * 100), 2)

    # Stress tests — run all scenarios
    stress_results = {}
    for key in SCENARIOS:
        stress_results[key] = run_stress_test(holdings_data, key, total_value)

    return {
        "portfolio_id": portfolio_id,
        "total_value": round(total_value, 2),
        "metrics": {
            "beta": beta,
            "sharpe_ratio": sharpe,
            "sortino_ratio": sortino,
            "annual_return_pct": annual_return,
            "hist_var_95": hist_var_95,
            "hist_var_99": hist_var_99,
            "param_var_95": param_var_95,
            "param_var_99": param_var_99,
            "hist_var_95_dollar": round(hist_var_95 * total_value, 2),
            "hist_var_99_dollar": round(hist_var_99 * total_value, 2),
        },
        "correlation": correlation,
        "stress_tests": stress_results,
        "holdings_count": len(available_tickers),
    }


@router.get("/{portfolio_id}/stress/{scenario_key}")
def run_single_stress_test(
    portfolio_id: int,
    scenario_key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    portfolio = db.query(Portfolio).filter(
        Portfolio.id == portfolio_id,
        Portfolio.owner_id == current_user.id
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio_id).all()
    holdings_data = []
    for h in holdings:
        price = get_current_price(h.ticker)
        holdings_data.append({
            "ticker": h.ticker,
            "sector": h.sector or "Unknown",
            "quantity": h.quantity,
            "current_price": price,
            "market_value": price * h.quantity,
        })

    total_value = sum(h["market_value"] for h in holdings_data)
    return run_stress_test(holdings_data, scenario_key, total_value)