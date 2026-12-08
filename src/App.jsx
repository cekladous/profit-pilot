import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Customers from '@/pages/Customers';
import Quotes from '@/pages/Quotes';
import Orders from '@/pages/Orders';
import Products from '@/pages/Products';
import Inventory from '@/pages/Inventory';
import Machines from '@/pages/Machines';
import Materials from '@/pages/Materials';
import Jobs from '@/pages/Jobs';
import Expenses from '@/pages/Expenses';
import Reconciliation from '@/pages/Reconciliation';
import Settings from '@/pages/Settings';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand">
        <p className="font-mono text-sm text-clay">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/quotes" element={<Quotes />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/products" element={<Products />} />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/machines" element={<Machines />} />
        <Route path="/materials" element={<Materials />} />
        <Route path="/jobs" element={<Jobs />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/reconciliation" element={<Reconciliation />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
