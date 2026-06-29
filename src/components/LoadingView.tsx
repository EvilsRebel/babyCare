import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

interface LoadingViewProps {
  label?: string;
}

export function LoadingView({ label = '应用启动中...' }: LoadingViewProps) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#1f6feb" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f9fc',
    padding: 24,
  },
  label: {
    marginTop: 12,
    fontSize: 16,
    color: '#1f2937',
  },
});
