export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { ensureSetupCode } = await import('./lib/setup');
    ensureSetupCode(); // migriert die DB beim Start und loggt ggf. den Setup-Code
  }
}
