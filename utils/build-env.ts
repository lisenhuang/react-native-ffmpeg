import * as Updates from 'expo-updates'
import Constants from 'expo-constants'

export const getBuildEnv = (): string | undefined => {
  const updatesExtra = (Updates.manifest as any)?.extra
  const constantsManifestExtra = (Constants.manifest as any)?.extra
  const expoConfigExtra = (Constants.expoConfig?.extra as any)
  return updatesExtra?.BUILD_ENV ?? constantsManifestExtra?.BUILD_ENV ?? expoConfigExtra?.BUILD_ENV
}
