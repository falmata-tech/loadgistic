import { Redirect, useLocalSearchParams } from 'expo-router';
import FleetScreen from '../../screens/fleet';

export default function FleetRoute() {
  const { id, view } = useLocalSearchParams();
  // Bare links open Home. FleetScreen validates record links and checks access
  // before it requests a vehicle or opens a management tab.
  if (id !== undefined || view !== undefined) return <FleetScreen />;
  return <Redirect href="/account?tab=vehicles" />;
}
