export type Category = 'identite' | 'sante' | 'social' | 'reclamation' | 'transport' | 'travail';

export type Source = { id: string; title: string; url: string; checked_on: string; excerpt: string };

export type Localized = Record<string, string>;

export type Service = {
  id: string;
  version: string;
  category: Category;
  institution: string;
  title: Localized;
  summary: Localized;
  steps: { text: Localized; source_id: string }[];
  limits: Localized;
  sources: Source[];
};

export type RecentItem = { id: string; title: string; at: string };

export type Tab = 'home' | 'assistant' | 'fhemni' | 'services' | 'community' | 'profile';
