export interface ApplicationIdentityConfig {
  appName: string;
  shortName: string;
  version: string;
  nativeProjectExtension: string;
  schemaVersion: string;
  defaultLocale: 'pt-BR' | 'en-US';
}

export const DEFAULT_APP_CONFIG: ApplicationIdentityConfig = {
  appName: 'Studio Pixel Art',
  shortName: 'Studio Pixel Art',
  version: '3.3.2',
  nativeProjectExtension: '.pxforge',
  schemaVersion: '2.0.0',
  defaultLocale: 'pt-BR',
};

let currentAppConfig: ApplicationIdentityConfig = { ...DEFAULT_APP_CONFIG };

export function getAppConfig(): ApplicationIdentityConfig {
  return currentAppConfig;
}

export function setAppConfig(overrides: Partial<ApplicationIdentityConfig>): ApplicationIdentityConfig {
  currentAppConfig = {
    ...currentAppConfig,
    ...overrides,
  };
  return currentAppConfig;
}
