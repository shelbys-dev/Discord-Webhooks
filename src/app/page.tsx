import { Suspense } from "react";
import App from "@/components/App";

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="boot">
          <div className="boot-spinner" aria-hidden="true" />
          <p>Chargement de l&apos;éditeur… / Loading editor…</p>
        </div>
      }
    >
      <App />
    </Suspense>
  );
}
