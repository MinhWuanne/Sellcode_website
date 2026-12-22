export interface ThemeManifest {
  id: string; name: string; version: string; supportedProjectTypes: string[]; previewImage?: string;
  entrypoints: { tokens: string; styles: string; templates: string[] };
}
