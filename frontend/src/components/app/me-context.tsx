"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";

import { api, unwrap, type Me } from "@/lib/api/client";

export const ME_KEY = ["me"] as const;

/** Seeds the "me" query with what the server already loaded, and applies the saved theme. */
export function MeProvider({ me, children }: { me: Me; children: ReactNode }) {
  const queryClient = useQueryClient();
  // Runs once, during the first render, so children can read "me" immediately.
  useState(() => queryClient.setQueryData(ME_KEY, me));

  const { setTheme } = useTheme();
  const savedTheme = me.profile.theme;
  useEffect(() => {
    setTheme(savedTheme);
  }, [savedTheme, setTheme]);

  return <>{children}</>;
}

export function useMe(): Me {
  const { data } = useQuery({
    queryKey: ME_KEY,
    queryFn: () => unwrap(api.GET("/api/auth/me")),
  });
  if (!data) throw new Error("useMe must be used inside MeProvider");
  return data;
}
