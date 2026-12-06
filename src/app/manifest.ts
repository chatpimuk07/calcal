import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CalCal — Calorie & Macro Tracker",
    short_name: "CalCal",
    description:
      "AI-powered calorie and macro tracker with photo & natural language food logging.",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#10b981",
    orientation: "portrait",
  };
}
