export function onceUntilBackNavigation(action: () => void): () => void {
  let triggered = false;

  if (typeof window !== "undefined") {
    window.addEventListener("pageshow", (event: PageTransitionEvent) => {
      if (event.persisted) triggered = false;
    });
  }

  return () => {
    if (triggered) return;
    triggered = true;
    action();
  };
}
