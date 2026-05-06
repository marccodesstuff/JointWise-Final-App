'use client';

import React, { useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useRouter, usePathname } from "next/navigation";

// Legacy per-user layout. After migrating pages to root-level routes we keep
// this file as a small redirector so visiting /:userId/* doesn't render a
// nested Layout (which caused the double sidebar). Instead of always
// redirecting to `/dashboard`, strip the leading `/:userId` segment and
// navigate to the equivalent root-level path (e.g. `/:userId/file-folder/123` -> `/file-folder/123`).
export default function UserLayout({ children }: { children: React.ReactNode }) {
  const { isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [shouldRedirect, setShouldRedirect] = React.useState<boolean | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!pathname) {
      setShouldRedirect(true);
      router.replace('/dashboard');
      return;
    }

    const parts = pathname.split('/').filter(Boolean);
    // If there's no leading segment, fall back to dashboard
    if (parts.length === 0) {
      setShouldRedirect(true);
      router.replace('/dashboard');
      return;
    }

    // Only redirect for legacy per-user routes that were moved to root-level.
    // Allow per-user child routes (for example 'file-folder') to render normally.
    const legacyMoved = new Set(['dashboard', 'patient-record', 'upload-study', 'settings']);
    const nextSegment = parts[1];

    if (nextSegment && legacyMoved.has(nextSegment)) {
      const stripped = '/' + parts.slice(1).join('/');
      const target = stripped === '/' ? '/dashboard' : stripped;
      if (pathname !== target) {
        setShouldRedirect(true);
        router.replace(target);
        return;
      }
    }

    // No redirect needed — render the children normally.
    setShouldRedirect(false);
  }, [isLoading, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  // If we haven't determined redirect vs render yet, render nothing until effect runs.
  if (shouldRedirect === null) return null;

  // When we should redirect, return null while the client router performs the replacement.
  if (shouldRedirect) return null;

  // Otherwise render the nested children (per-user child routes are shown here).
  return <>{children}</>;
}