export interface ProviderRef {
  component: string;
  from: string;
}

function nest(providers: ProviderRef[], indent: string): string {
  if (providers.length === 0) return `${indent}{children}`;
  const [first, ...rest] = providers;
  return [
    `${indent}<${first.component}>`,
    nest(rest, indent + " "),
    `${indent}</${first.component}>`,
  ].join("\n");
}

export function renderAppProviders(providers: ProviderRef[]): string {
  const imports = providers.map(
    (p) => `import { ${p.component} } from "${p.from}";`,
  );
  return [
    'import type { PropsWithChildren } from "react";',
    ...imports,
    "",
    "export function AppProviders({ children }: PropsWithChildren) {",
    "  return (",
    nest(providers, "    "),
    "  );",
    "}",
    "",
  ].join("\n");
}
