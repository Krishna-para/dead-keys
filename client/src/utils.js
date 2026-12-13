/** Tiny event-based toast: call toast('message') from anywhere. */
export const toast = (message) => window.dispatchEvent(new CustomEvent('tn-toast', { detail: message }));
