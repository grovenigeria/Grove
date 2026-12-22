import { notFound } from "next/navigation";
import TreeAnchorsClient from "./TreeAnchorsClient";

export default function DevTreeAnchorsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <TreeAnchorsClient />;
}
