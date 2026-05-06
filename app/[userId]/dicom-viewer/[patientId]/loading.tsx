export default function Loading() {
  // Route-level loading UI while Next.js fetches and hydrates the page
  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full border-4 border-muted-foreground/30 border-t-primary animate-spin" />
        <div className="text-sm text-muted-foreground">Loading DICOM Viewer…</div>
      </div>
    </div>
  );
}
