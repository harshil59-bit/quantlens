from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.portfolio import Portfolio, Holding
from app.models.user import User
from app.routes.auth import get_current_user
from app.services.news_service import fetch_news
from app.services.sentiment_service import analyze_articles

router = APIRouter(prefix="/sentiment", tags=["sentiment"])


@router.get("/{portfolio_id}/{holding_id}")
def get_holding_sentiment(
    portfolio_id: int,
    holding_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    portfolio = db.query(Portfolio).filter(
        Portfolio.id == portfolio_id,
        Portfolio.owner_id == current_user.id
    ).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holding = db.query(Holding).filter(
        Holding.id == holding_id,
        Holding.portfolio_id == portfolio_id
    ).first()
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")

    # Fetch news
    articles = fetch_news(holding.ticker, holding.company_name or holding.ticker)
    if not articles:
        raise HTTPException(status_code=404, detail="No news found for this ticker")

    # Run FinBERT
    result = analyze_articles(articles)

    return {
        "ticker": holding.ticker,
        "company_name": holding.company_name,
        "sector": holding.sector,
        **result
    }