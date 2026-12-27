export const common = {
  // The product name. Rendered in the navbar, footer and landing page.
  appName: 'Webapp Starter',
  copyright: '© {{appName}}',
  close: 'Close',
  dismiss: 'Dismiss',
  cancel: 'Cancel',
  save: 'Save',
  saving: 'Saving…',
  retry: 'Retry',
  loading: 'Loading…',
  pageNotFound: 'Page not found.',
  comingSoon: 'Coming soon.',
  // Shown in a page's place when it fails to render (PageErrorBoundary).
  pageError: {
    reload: 'Reload',
    staleTitle: 'This page didn’t load.',
    staleBody: 'A new version of the app may have been published. Reload to get it.',
    title: 'Something went wrong on this page.',
    body: 'Reload the page to try again.',
  },
} as const;
