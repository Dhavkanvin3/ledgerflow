import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LedgerFlow Expense Tracker",
    short_name: "LedgerFlow",
    description:
      "Clean personal expense tracker with spending insights across web and mobile.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0f766e",
  };
}
