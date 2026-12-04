/**
 * Register an Alpine.data component whether Alpine has started yet or not.
 *
 * In production builds the Alpine entry script can run before a component's
 * own module script, so the `alpine:init` event has already fired and a plain
 * listener never runs. When that happens, register straight away and
 * re-initialise any elements Alpine already walked without the data.
 */
export function registerAlpineData(
  name: string,
  factory: (...args: any[]) => Record<string, unknown>,
) {
  const register = () => {
    // @ts-ignore
    window.Alpine.data(name, factory);
  };

  // @ts-ignore
  const alpine = window.Alpine;
  if (!alpine) {
    document.addEventListener("alpine:init", register);
    return;
  }

  register();
  document
    .querySelectorAll<HTMLElement>(`[x-data^="${name}"]`)
    .forEach((el) => {
      alpine.destroyTree(el);
      delete (el as any)._x_dataStack;
      alpine.initTree(el);
    });
}
