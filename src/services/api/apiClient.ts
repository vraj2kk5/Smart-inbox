import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiError } from '@/types/smartInbox';

export type ApiMode = 'mock' | 'live';

export const API_MODE: ApiMode =
  (import.meta.env.VITE_API_MODE as string | undefined) === 'live' ? 'live' : 'mock';

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:4000/api';

export const SSE_URL =
  (import.meta.env.VITE_SSE_URL as string | undefined) || 'http://localhost:4000/api/events';

export const ENABLE_MOCK_LATENCY =
  (import.meta.env.VITE_ENABLE_MOCK_LATENCY as string | undefined) !== 'false';

/**
 * ASSUMPTION: The main platform supplies authentication via HttpOnly cookies
 * (withCredentials: true) or an access token stored in session/memory.
 * Module 6 never embeds secrets or social/n8n tokens.
 */
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function normalizeApiError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ code?: string; message?: string; details?: Record<string, unknown> }>;
    return {
      status: axiosErr.response?.status ?? 0,
      code: axiosErr.response?.data?.code ?? axiosErr.code ?? 'NETWORK_ERROR',
      message:
        axiosErr.response?.data?.message ??
        axiosErr.message ??
        'An unexpected network error occurred.',
      details: axiosErr.response?.data?.details,
    };
  }
  if (error instanceof Error) {
    return {
      status: 500,
      code: 'CLIENT_ERROR',
      message: error.message,
    };
  }
  return {
    status: 500,
    code: 'UNKNOWN_ERROR',
    message: 'An unexpected error occurred.',
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
