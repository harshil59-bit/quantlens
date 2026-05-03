import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8000',
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const authAPI = {
  register: (data: { email: string; name: string; password: string }) =>
    api.post('/auth/register', data),

  login: async (email: string, password: string) => {
    const form = new URLSearchParams()
    form.append('username', email)
    form.append('password', password)
    const res = await api.post('/auth/login', form, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    return res.data
  },

  me: () => api.get('/auth/me'),
}

export const portfolioAPI = {
  getAll: () => api.get('/portfolio/'),
  create: (data: { name: string; description?: string }) => api.post('/portfolio/', data),
  getHoldings: (id: number) => api.get(`/portfolio/${id}/holdings`),
  addHolding: (id: number, data: { ticker: string; quantity: number; avg_buy_price: number }) =>
    api.post(`/portfolio/${id}/holdings`, data),
  deleteHolding: (portfolioId: number, holdingId: number) =>
    api.delete(`/portfolio/${portfolioId}/holdings/${holdingId}`),
}

export const riskAPI = {
  getMetrics: (portfolioId: number) => api.get(`/risk/${portfolioId}`),
  runStressTest: (portfolioId: number, scenario: string) =>
    api.get(`/risk/${portfolioId}/stress/${scenario}`),
}

export const sentimentAPI = {
  getHoldingSentiment: (portfolioId: number, holdingId: number) =>
    api.get(`/sentiment/${portfolioId}/${holdingId}`),
}

export const thesisAPI = {
  create: (holdingId: number, data: {
    reason?: string
    target_price?: number
    stop_loss?: number
    horizon_days?: number
    sentiment_tag?: string
  }) => api.post(`/thesis/${holdingId}`, data),
  get: (holdingId: number) => api.get(`/thesis/${holdingId}`),
  updateOutcome: (holdingId: number, outcome: string) =>
    api.patch(`/thesis/${holdingId}/outcome`, { outcome }),
  getAllForPortfolio: (portfolioId: number) =>
    api.get(`/thesis/portfolio/${portfolioId}/all`),
}