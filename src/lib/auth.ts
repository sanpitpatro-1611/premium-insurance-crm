const STORAGE_KEY = 'premium_crm_admin_session';

export const adminEmail = import.meta.env.VITE_ADMIN_EMAIL || 'admin@premiumcrm.com';
export const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'Premium#2026';

export const login = async (email: string, password: string) => {
  if (email.trim().toLowerCase() === adminEmail.trim().toLowerCase() && password === adminPassword) {
    localStorage.setItem(STORAGE_KEY, email.trim().toLowerCase());
    return true;
  }

  throw new Error('Invalid email or password.');
};

export const logout = () => {
  localStorage.removeItem(STORAGE_KEY);
};

export const isAuthenticated = () => {
  return Boolean(localStorage.getItem(STORAGE_KEY));
};
