// The page's side of the bridge to the shell's parts in Swift. The page calls it by the object
// Capacitor puts into the page itself, so no package of Capacitor is in the build the site serves.

/** The page's side of Capacitor's bridge, as far as it is called here. */
interface Bridge {
  nativePromise(plugin: string, method: string, options: object): Promise<unknown>;
  nativeCallback(
    plugin: string,
    method: string,
    options: object,
    callback: (answer: unknown) => void,
  ): unknown;
}

const bridgeOf = () => (globalThis as { Capacitor?: Partial<Bridge> }).Capacitor;

/** An error with the `code` a caller reads it by. */
export const failure = (code: string) => Object.assign(new Error(code), { code });

/** Calls a method of a part in Swift; rejects with the part's code, or `no-bridge` outside the shell. */
export async function askShell(plugin: string, method: string, options: object): Promise<unknown> {
  const bridge = bridgeOf();
  if (typeof bridge?.nativePromise !== "function") throw failure("no-bridge");
  return bridge.nativePromise(plugin, method, options);
}

/**
 * Calls a method of a part in Swift that answers many times: `told` gets each answer, and null for
 * a refusal of the bridge itself. Throws `no-bridge` outside the shell.
 */
export function hearShell(
  plugin: string,
  method: string,
  options: object,
  told: (answer: unknown) => void,
): void {
  const bridge = bridgeOf();
  if (typeof bridge?.nativeCallback !== "function") throw failure("no-bridge");
  bridge.nativeCallback(plugin, method, options, told);
}
