import type {ReactElement} from 'react';
import {Redirect, useLocalSearchParams} from 'expo-router';
import {customerLinkUuid} from '../navigation/customer-app-link';

// Validate the route before the detail or recovery screen mounts its query.
// A missing ID would otherwise request the collection or a malformed path.
export function ShipmentRoute({children}:{children:ReactElement}) {
  const {id}=useLocalSearchParams();
  if(typeof id!=='string'||!customerLinkUuid.test(id))return <Redirect href="/link-unavailable"/>;
  return children;
}
