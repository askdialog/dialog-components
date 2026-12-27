// Every call runs on the merchant's page: a mistake warns, nothing throws.
export const warn = (message: string): void => {
  try {
    console.warn(`[@askdialog/tracker] ${message}`);
  } catch {
    // No console.
  }
};
