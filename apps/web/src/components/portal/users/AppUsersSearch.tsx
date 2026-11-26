"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ds/Input";

const DEBOUNCE_MS = 300;

/** Ported from Cue Admin Portal.dc.html's users-page search input.
 * Debounces into the URL's own `?q=` rather than component state, so the
 * actual filtering happens as a real admin_list_app_users(search) call on
 * the server (page.tsx), not a client-side filter of an already-fetched
 * page. */
export function AppUsersSearch({ initialValue }: { initialValue: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(initialValue);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleChange(next: string) {
    setValue(next);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams);
      if (next.trim()) params.set("q", next);
      else params.delete("q");
      router.replace(`${pathname}?${params.toString()}`);
    }, DEBOUNCE_MS);
  }

  return (
    <Input
      icon="search"
      aria-label="Search name or email"
      placeholder="Search name or email"
      value={value}
      onChange={(e) => handleChange(e.target.value)}
    />
  );
}
