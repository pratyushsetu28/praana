// iOS uses Supabase browser OAuth by default. An optional native client can
// register its URL scheme here without changing the Android configuration.
module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  return {
    ...config,
    plugins: config.plugins.flatMap(plugin => {
      if (plugin !== '@react-native-google-signin/google-signin') return [plugin];
      return iosClientId ? [[plugin, {
        iosUrlScheme: `com.googleusercontent.apps.${iosClientId.replace('.apps.googleusercontent.com', '')}`,
      }]] : [];
    }),
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
    },
  };
};
