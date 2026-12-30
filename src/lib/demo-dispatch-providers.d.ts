export type DemoDispatchProvider = {handle: string; name: string; vehicleCount: number};
export const MAX_DEMO_DISPATCH_VEHICLES: number;
export function demoDispatchProviders(value: unknown): DemoDispatchProvider[];
