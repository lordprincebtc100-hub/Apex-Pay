export async function register() {
  const { assertSandboxStartup } = await import("./server/adapters");
  assertSandboxStartup();
}
