from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routes import auth, portfolio, risk, sentiment, thesis
import app.models.user
import app.models.portfolio

Base.metadata.create_all(bind=engine)

app = FastAPI(title="QuantLens API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(portfolio.router)
app.include_router(risk.router)
app.include_router(sentiment.router)
app.include_router(thesis.router)

@app.get("/")
def root():
    return {"message": "QuantLens API is running"}