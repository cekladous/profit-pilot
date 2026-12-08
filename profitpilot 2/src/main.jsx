import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, MutationCache } from '@tanstack/react-query';
import { AuthProvider } from '@/lib/AuthContext';
import App from './App.jsx';
import './index.css';

const queryClient = new QueryClient({
  // Any failed save/delete anywhere in the app shows one visible banner
  // (see Layout) instead of failing silently.
  mutationCache: new MutationCache({
    onError: (error) => {
      window.dispatchEvent(new CustomEvent('app-error', { detail: error?.message || 'Something went wrong.' }));
    },
  }),
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
