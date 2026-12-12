export function proxyImg(url: string | null | undefined): string {
  if (!url) return '';
  // Only proxy external images that need it
  if (url.startsWith('http') && !url.startsWith(process.env.NEXT_PUBLIC_APP_URL ?? 'https://capelo-fc.vercel.app')) {
    return `/api/img?url=${encodeURIComponent(url)}`;
  }
  return url;
}
