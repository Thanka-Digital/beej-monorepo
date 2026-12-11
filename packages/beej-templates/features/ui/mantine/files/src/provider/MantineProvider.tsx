import "@mantine/core/styles.css";
import type { PropsWithChildren } from "react";

import { MantineProvider } from "@mantine/core";
import { customTheme } from "../theme/theme";

export function MProvider({ children }: PropsWithChildren) {
  return <MantineProvider theme={customTheme}>{children}</MantineProvider>;
}
