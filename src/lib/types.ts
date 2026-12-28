export type Lang = 'it' | 'es';

export type Photo = { id: number; position: number; url: string };

export type Profile = {
  display_name: string | null;
  country: string | null;
  city: string | null;
  bio: string | null;
  identity: string | null;
  relationship_status: string | null;
  preferences: string[];
  looking_for: string[];
  interests: string[];
  spoken_languages: string[];
  completed: boolean;
};

export type Me = {
  id: number;
  email: string;
  role: 'user' | 'admin';
  language: Lang;
  age: number | null;
  email_verified: boolean;
  /** Verifica della persona fatta sul telefono (Fase 3b) */
  verified?: boolean;
  verification_required?: boolean;
  profile: Profile;
  location_shared: boolean;
  photos: Photo[];
};

export type Tokens = { access_token: string; refresh_token: string; expires_in: number };

export type LoginResponse = Tokens & { me: Me };

export type Options = Record<string, string[]>;
