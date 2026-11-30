export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { initDb } = await import('./src/serverApp');
      await initDb();
    } catch (err) {
      console.error('[Instrumentation] Database initialization warning:', err);
    }
  }
}
