export interface DependencyNames {
  dependencies?: string[];
  devDependencies?: string[];
}

export const PACKAGE_MANIFEST: Record<string, DependencyNames> = {
  jotai: { dependencies: ["jotai"] },
  zustand: { dependencies: ["zustand"] },
  redux: { dependencies: ["@reduxjs/toolkit", "react-redux"] },
  axios: { dependencies: ["axios"] },
  "react-query": {
    dependencies: ["@tanstack/react-query"],
    devDependencies: ["@tanstack/react-query-devtools"],
  },
  chakra: {
    dependencies: [
      "@chakra-ui/react",
      "@emotion/react",
      "@emotion/styled",
      "framer-motion",
      "next-themes",
      "iconsax-reactjs",
    ],
  },
  mantine: { dependencies: ["@mantine/core", "@mantine/hooks"] },
  tailwindcss: { devDependencies: ["tailwindcss", "postcss", "autoprefixer"] },
};
