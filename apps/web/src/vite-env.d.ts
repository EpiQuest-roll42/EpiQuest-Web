interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'mock' | 'http' | '';
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_MOCK_SESSION?: 'authenticated' | 'anonymous' | '';
}
