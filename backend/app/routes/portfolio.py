from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from app.database import get_db
from app.models.portfolio import Portfolio, Holding
from app.models.user import User
from app.routes.auth import get_current_user
from app.services.market_data import get_current_price, get_company_info

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


class PortfolioCreate(BaseModel):
    name: str
    description: Optional[str] = None


class HoldingCreate(BaseModel):
    ticker: str
    quantity: float
    avg_buy_price: float


@router.post("/", status_code=201)
def create_portfolio(data: PortfolioCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    portfolio = Portfolio(name=data.name, description=data.description, owner_id=current_user.id)
    db.add(portfolio)
    db.commit()
    db.refresh(portfolio)
    return portfolio


@router.get("/")
def get_portfolios(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Portfolio).filter(Portfolio.owner_id == current_user.id).all()


@router.get("/{portfolio_id}")
def get_portfolio(portfolio_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    portfolio = db.query(Portfolio).filter(Portfolio.id == portfolio_id, Portfolio.owner_id == current_user.id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    return portfolio


@router.post("/{portfolio_id}/holdings", status_code=201)
def add_holding(portfolio_id: int, data: HoldingCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    portfolio = db.query(Portfolio).filter(Portfolio.id == portfolio_id, Portfolio.owner_id == current_user.id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    info = get_company_info(data.ticker)
    holding = Holding(
        portfolio_id=portfolio_id,
        ticker=data.ticker.upper(),
        company_name=info.get("name", data.ticker),
        quantity=data.quantity,
        avg_buy_price=data.avg_buy_price,
        sector=info.get("sector", "Unknown")
    )
    db.add(holding)
    db.commit()
    db.refresh(holding)
    return holding


@router.get("/{portfolio_id}/holdings")
def get_holdings(portfolio_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    portfolio = db.query(Portfolio).filter(Portfolio.id == portfolio_id, Portfolio.owner_id == current_user.id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio_id).all()
    result = []
    for h in holdings:
        current_price = get_current_price(h.ticker)
        market_value = current_price * h.quantity
        gain_loss = (current_price - h.avg_buy_price) * h.quantity
        gain_loss_pct = ((current_price - h.avg_buy_price) / h.avg_buy_price) * 100
        result.append({
            "id": h.id,
            "ticker": h.ticker,
            "company_name": h.company_name,
            "sector": h.sector,
            "quantity": h.quantity,
            "avg_buy_price": h.avg_buy_price,
            "current_price": round(current_price, 2),
            "market_value": round(market_value, 2),
            "gain_loss": round(gain_loss, 2),
            "gain_loss_pct": round(gain_loss_pct, 2),
        })
    return result


@router.delete("/{portfolio_id}/holdings/{holding_id}", status_code=204)
def delete_holding(portfolio_id: int, holding_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    holding = db.query(Holding).filter(Holding.id == holding_id, Holding.portfolio_id == portfolio_id).first()
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")
    db.delete(holding)
    db.commit()