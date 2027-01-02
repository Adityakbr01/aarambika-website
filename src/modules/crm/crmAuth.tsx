import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { CrmUser } from './crmApi';

export type CrmAuthValue = {
  user: CrmUser;
  userType: number;
  isAdmin: boolean;
  isUser: boolean;
  canDelete: boolean;
  hasEmail: boolean;
  hasWhatsApp: boolean;
  tokenExpiresAt?: string;
};

const CrmAuthContext = createContext<CrmAuthValue | null>(null);

export function CrmAuthProvider({ user, children }: { user: CrmUser; children: ReactNode }) {
  const value = useMemo<CrmAuthValue>(() => {
    const rawRole = user.role !== undefined ? Number(user.role) : NaN;
    const userType = typeof user.userType === 'number' && Number.isFinite(user.userType)
      ? user.userType
      : (Number.isFinite(rawRole) && rawRole > 0 ? rawRole : 2);
    const isAdmin = userType >= 2;
    const isUser = userType === 1;
    const hasEmail = user.isEmail !== undefined ? user.isEmail : true;
    const hasWhatsApp = user.isWhatsApp !== undefined ? user.isWhatsApp : true;

    return {
      user,
      userType,
      isAdmin,
      isUser,
      canDelete: isAdmin,
      hasEmail,
      hasWhatsApp,
      tokenExpiresAt: user.tokenExpiresAt,
    };
  }, [user]);

  return <CrmAuthContext.Provider value={value}>{children}</CrmAuthContext.Provider>;
}

export function useCrmAuth(): CrmAuthValue {
  const ctx = useContext(CrmAuthContext);
  if (!ctx) throw new Error('useCrmAuth must be used inside CrmAuthProvider');
  return ctx;
}
