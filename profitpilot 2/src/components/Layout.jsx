import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import {
  LayoutDashboard, Users, FileText, ShoppingBag, Package,
  Boxes, Receipt, GitMerge, Settings as SettingsIcon, LogOut,
  Wrench, Layers, ClipboardList,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/quotes', label: 'Quotes', icon: FileText },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/jobs', label: 'Jobs', icon: ClipboardList },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/materials', label: 'Materials', icon: Layers },
  { to: '/machines', label: 'Machines', icon: Wrench },
  { to: '/inventory', label: 'Inventory', icon: Boxes },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/reconciliation', label: 'Reconciliation', icon: GitMerge },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function Layout({ children }) {
  const { shop, signOut } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      setError(e.detail);
      setTimeout(() => setError(null), 8000);
    };
    window.addEventListener('app-error', handler);
    return () => window.removeEventListener('app-error', handler);
  }, []);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-sand">
      <aside className="w-full md:w-56 md:min-h-screen border-b md:border-b-0 md:border-r border-line bg-white flex flex-col">
        <div className="px-5 py-5 border-b border-line">
          <p className="font-display text-lg" style={{ color: '#2B2420' }}>
            {shop?.business_name || 'My Shop'}
          </p>
          <p className="font-mono text-[10px]" style={{ color: '#B0A48F' }}>Profit Pilot</p>
        </div>

        <nav className="flex-1 px-2 py-3 md:py-4 flex md:block overflow-x-auto md:space-y-0.5 gap-1 md:gap-0">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded whitespace-nowrap font-mono text-sm transition-colors ${
                  isActive ? 'bg-sand text-clay font-bold' : 'text-stone-600 hover:bg-sand'
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={signOut}
          className="flex items-center gap-2.5 px-5 py-4 border-t border-line font-mono text-xs text-stone-500 hover:text-stone-800"
        >
          <LogOut size={14} /> Sign out
        </button>
      </aside>

      <main className="flex-1 overflow-y-auto min-w-0">
        {error && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-3 font-mono text-sm text-red-700 flex justify-between">
            <span>Couldn't save: {error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss">✕</button>
          </div>
        )}
        <div className="max-w-6xl mx-auto px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
