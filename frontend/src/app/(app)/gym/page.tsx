import type { Metadata } from "next";

import { GymPage } from "@/components/gym/gym-page";

export const metadata: Metadata = { title: "Gym" };

export default function Page() {
  return <GymPage />;
}
