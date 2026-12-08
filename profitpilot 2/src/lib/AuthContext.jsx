import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) loadShop(session.user);
      else setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) loadShop(session.user);
      else {
        setShop(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Every new user gets a `shops` row automatically (mirrors Base44's
  // setupNewUser function) the first time they sign in.
  async function loadShop(authUser) {
    let { data: shopRow } = await supabase
      .from('shops')
      .select('*')
      .eq('owner_email', authUser.email)
      .maybeSingle();

    if (!shopRow) {
      const { data: newShop, error } = await supabase
        .from('shops')
        .insert({ owner_email: authUser.email, business_name: 'My Shop' })
        .select()
        .single();
      if (!error) {
        shopRow = newShop;
        // also seed default settings + a default budget plan
        await supabase.from('settings').insert({ shop_id: newShop.id });
        await supabase.from('budget_plans').insert({ shop_id: newShop.id, name: 'Default Budget' });
        await supabase.from('subscriptions').insert({ shop_id: newShop.id, plan_id: 'free' });
      }
    }
    setShop(shopRow);
    setLoading(false);
  }

  const signIn = (email, password) => supabase.auth.signInWithPassword({ email, password });
  const signUp = (email, password) => supabase.auth.signUp({ email, password });
  const signOut = () => supabase.auth.signOut();

  return (
    <AuthContext.Provider value={{ user, shop, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
