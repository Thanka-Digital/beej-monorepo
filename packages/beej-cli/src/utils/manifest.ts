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
      "react-icons",
    ],
  },
  mantine: {
    dependencies: ["@mantine/core", "@mantine/hooks"],
    devDependencies: ["postcss-preset-mantine", "postcss-simple-vars"],
  },
  tailwindcss: {
    dependencies: [
      "@floating-ui/react",
      "class-variance-authority",
      "clsx",
      "tailwind-merge",
    ],
    devDependencies: ["tailwindcss", "postcss", "autoprefixer"],
  },
  "react-router": {
    dependencies: ["react-router-dom"],
  },
};
