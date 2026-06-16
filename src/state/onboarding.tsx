import { createContext, useContext, useMemo, useState } from 'react';

export type AgeRange = '<18' | '18-24' | '25-34' | '35-44' | '45+';

type OnboardingDraft = {
  name: string;
  ageRange: AgeRange | null;
  reasons: string[];
  startingBalanceCents: number;
};

type OnboardingContextValue = OnboardingDraft & {
  set: (patch: Partial<OnboardingDraft>) => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [draft, setDraft] = useState<OnboardingDraft>({
    name: '',
    ageRange: null,
    reasons: [],
    startingBalanceCents: 0,
  });

  const value = useMemo<OnboardingContextValue>(
    () => ({
      ...draft,
      set: (patch) => setDraft((d) => ({ ...d, ...patch })),
    }),
    [draft],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used within OnboardingProvider');
  return ctx;
}
