export async function register() {
  // Only run the sync loop inside the Node.js server, not during the edge runtime or build.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startScheduler } = await import("./lib/scheduler");
    startScheduler();
  }
}
