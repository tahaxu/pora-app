import { DEFAULT_SKIN_PROFILE, useApp } from './AppContext';
import type { SkinProfile } from '../types/inci';

export { DEFAULT_SKIN_PROFILE };

export function useSkinProfile(): {
  profile: SkinProfile;
  setProfile: (next: SkinProfile) => void;
} {
  const { profile, setProfile } = useApp();
  return { profile, setProfile };
}
