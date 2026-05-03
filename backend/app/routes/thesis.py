from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from app.database import get_db
from app.models.portfolio import Holding, Thesis
from app.models.user import User
from app.routes.auth import get_current_user

router = APIRouter(prefix="/thesis", tags=["thesis"])


class ThesisCreate(BaseModel):
    reason: Optional[str] = None
    target_price: Optional[float] = None
    stop_loss: Optional[float] = None
    horizon_days: Optional[int] = None
    sentiment_tag: Optional[str] = None


class ThesisOutcome(BaseModel):
    outcome: str  # "played_out", "stopped_out", "thesis_broken", "still_open"


@router.post("/{holding_id}")
def create_thesis(
    holding_id: int,
    data: ThesisCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    holding = db.query(Holding).filter(Holding.id == holding_id).first()
    if not holding:
        raise HTTPException(status_code=404, detail="Holding not found")

    # Delete existing thesis if any
    existing = db.query(Thesis).filter(Thesis.holding_id == holding_id).first()
    if existing:
        db.delete(existing)
        db.commit()

    thesis = Thesis(
        holding_id=holding_id,
        reason=data.reason,
        target_price=data.target_price,
        stop_loss=data.stop_loss,
        horizon_days=data.horizon_days,
        sentiment_tag=data.sentiment_tag,
        outcome="still_open"
    )
    db.add(thesis)
    db.commit()
    db.refresh(thesis)
    return thesis


@router.get("/{holding_id}")
def get_thesis(
    holding_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    thesis = db.query(Thesis).filter(Thesis.holding_id == holding_id).first()
    if not thesis:
        raise HTTPException(status_code=404, detail="No thesis found")
    return thesis


@router.patch("/{holding_id}/outcome")
def update_outcome(
    holding_id: int,
    data: ThesisOutcome,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    thesis = db.query(Thesis).filter(Thesis.holding_id == holding_id).first()
    if not thesis:
        raise HTTPException(status_code=404, detail="No thesis found")
    thesis.outcome = data.outcome
    db.commit()
    db.refresh(thesis)
    return thesis


@router.get("/portfolio/{portfolio_id}/all")
def get_all_theses(
    portfolio_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio_id).all()
    holding_ids = [h.id for h in holdings]
    theses = db.query(Thesis).filter(Thesis.holding_id.in_(holding_ids)).all()

    result = []
    for t in theses:
        holding = next((h for h in holdings if h.id == t.holding_id), None)
        result.append({
            "holding_id": t.holding_id,
            "ticker": holding.ticker if holding else "Unknown",
            "company_name": holding.company_name if holding else "",
            "reason": t.reason,
            "target_price": t.target_price,
            "stop_loss": t.stop_loss,
            "horizon_days": t.horizon_days,
            "sentiment_tag": t.sentiment_tag,
            "outcome": t.outcome,
            "created_at": t.created_at,
        })
    return result