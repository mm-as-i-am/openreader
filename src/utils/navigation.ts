import { router, type Href } from 'expo-router';

/** Go back if possible; otherwise replace with a fallback route. */
export function safeBack(fallback: Href = '/') {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
