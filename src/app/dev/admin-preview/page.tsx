import { notFound } from "next/navigation";
import DevAdminPreviewClient from "./DevAdminPreviewClient";

export default function DevAdminPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DevAdminPreviewClient />;
}
