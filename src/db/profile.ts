import { db } from '@/db/client';
import { profile } from '@/db/schema';

export type OnboardingData = {
  name: string | null;
  ageRange: string | null;
  reasons: string[];
  startingBalance: number; // cents
  currency?: string;
};

/** Writes the single profile row that marks onboarding as complete. */
export async function completeOnboarding(data: OnboardingData) {
  await db.insert(profile).values({
    name: data.name,
    email: null, // dropped from v1 onboarding UI (spec §11 decision 1)
    ageRange: data.ageRange,
    reasons: JSON.stringify(data.reasons),
    currency: data.currency ?? 'USD',
    startingBalance: data.startingBalance,
    onboardedAt: new Date(),
  });
}
