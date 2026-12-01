import { Suspense } from "react";
import RoomClient from "./RoomClient";

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-svh flex items-center justify-center bg-sand">
          <div className="w-10 h-10 border-4 border-rope-red border-t-transparent rounded-full animate-spin" />
        </main>
      }
    >
      <RoomClient />
    </Suspense>
  );
}