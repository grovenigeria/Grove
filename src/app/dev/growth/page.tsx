import { notFound } from "next/navigation";
import DevGrowthClient from "./DevGrowthClient";

export default function DevGrowthPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DevGrowthClient />;
}
