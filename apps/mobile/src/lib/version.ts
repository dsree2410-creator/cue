import Constants from "expo-constants";

// Single source of truth is app.config.ts (APP_VERSION_NAME/APP_VERSION_CODE,
// M18); read back at runtime via expo-constants rather than duplicating the
// numbers here, per that file's own comment.
export const appVersionName: string = Constants.expoConfig?.version ?? "0.0.0";
export const appVersionCode: number = Constants.expoConfig?.android?.versionCode ?? 0;
