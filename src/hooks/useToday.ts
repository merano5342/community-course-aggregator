import { useSyncExternalStore } from 'react';

// The date only matters at day granularity, so there is nothing to subscribe to.
const subscribe = () => () => {};

/** Today's local date as YYYY-MM-DD (sv-SE formats dates in ISO order). */
function getToday(): string {
  return new Date().toLocaleDateString('sv-SE');
}

export function useToday(): string {
  return useSyncExternalStore(subscribe, getToday, () => '');
}
