// Typed names of the public keys in app/.env (see .env.example)
declare module 'react-native-config' {
  export interface NativeConfig {
    SUPABASE_URL?: string;
    SUPABASE_ANON_KEY?: string;
    STRIPE_PUBLISHABLE_KEY?: string;
    GOOGLE_MAPS_API_KEY?: string;
  }
  export const Config: NativeConfig;
  export default Config;
}
