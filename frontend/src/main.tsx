import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import PortfolioPage from './pages/PortfolioPage'
import RiskPage from './pages/RiskPage'
import SentimentPage from './pages/SentimentPage'
import ThesisPage from './pages/ThesisPage'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/portfolio/:id" element={<PortfolioPage />} />
        <Route path="/portfolio/:id/risk" element={<RiskPage />} />
        <Route path="/portfolio/:id/sentiment" element={<SentimentPage />} />
        <Route path="/portfolio/:id/thesis" element={<ThesisPage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)