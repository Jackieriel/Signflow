
export interface TranslationItem {
  id: string;
  text: string;
  timestamp: number;
}

export interface UserProfile {
  email: string | null;
  uid: string;
  displayName: string | null;
}
