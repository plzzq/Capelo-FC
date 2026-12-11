// Type shim for lucide-react — the installed version ships its own types in
// newer releases but older node_modules installs may be missing them.
// This declaration is a fallback so that `tsc --noEmit` does not fail.
declare module "lucide-react";
