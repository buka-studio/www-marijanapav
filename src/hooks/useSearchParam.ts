import { useSyncExternalStore } from 'react';

const never = () => () => {};
const none = () => null;

// a param of the address the page was opened at: null on the server
export default function useSearchParam(name: string) {
  return useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get(name),
    none,
  );
}
