import React, { createContext, useContext, useMemo, useState } from 'react';
import type { SkinProfile } from '../types/inci';

export const DEFAULT_SKIN_PROFILE: SkinProfile = {
  skinType: 'oily',
  concerns: ['comedones', 'fungal'],
};

interface SkinProfileContextValue {
  profile: SkinProfile;
  setProfile: (next: SkinProfile) => void;
}

const SkinProfileContext = createContext<SkinProfileContextValue>({
  profile: DEFAULT_SKIN_PROFILE,
  setProfile: () => undefined,
});

export const SkinProfileProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [profile, setProfile] = useState<SkinProfile>(DEFAULT_SKIN_PROFILE);

  const value = useMemo(() => ({ profile, setProfile }), [profile]);

  return (
    <SkinProfileContext.Provider value={value}>
      {children}
    </SkinProfileContext.Provider>
  );
};

export function useSkinProfile(): SkinProfileContextValue {
  return useContext(SkinProfileContext);
}
