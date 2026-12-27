import axios from 'axios'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

// Dashboard analytics

export async function getAnalyticsOverview({ signal } = {}) {
  const response = await apiClient.get(
    '/api/analytics/overview',
    { signal },
  )

  return response.data
}

// Sales prediction dropdown options

export async function getPredictionOptions({ signal } = {}) {
  const response = await apiClient.get(
    '/api/prediction/options',
    { signal },
  )

  return response.data
}

// Random Forest sales prediction

export async function predictGameSales(payload) {
  const response = await apiClient.post(
    '/api/predict',
    payload,
  )

  return response.data
}

// RAG-powered AI market research

export async function askResearchQuestion(
  question,
  retrievalK = 5,
) {
  const response = await apiClient.post(
    '/api/ask',
    {
      question,
      retrieval_k: retrievalK,
    },
  )

  return response.data
}

// Dataset Explorer filter options

export async function getDatasetOptions({ signal } = {}) {
  const response = await apiClient.get(
    '/api/dataset/options',
    { signal },
  )

  return response.data
}

// Dataset Explorer search, filters, sorting, and pagination

export async function getDatasetGames(
  params = {},
  { signal } = {},
) {
  const response = await apiClient.get(
    '/api/dataset/games',
    {
      params,
      signal,
    },
  )

  return response.data
}

// Centralized API error handling

export function getApiErrorMessage(error) {
  const detail = error?.response?.data?.detail

  if (typeof detail === 'string') {
    return detail
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item.msg || 'Invalid request')
      .join(', ')
  }

  if (error?.code === 'ECONNABORTED') {
    return 'The request timed out. Please try again.'
  }

  if (!error?.response) {
    return (
      'Unable to connect to GameScope API. ' +
      'Make sure the FastAPI backend is running.'
    )
  }

  return 'Something went wrong while communicating with the GameScope API.'
}