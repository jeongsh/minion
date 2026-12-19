import { useLocale } from 'use-intl';
import { useCopy } from '@/lib/i18n';
import { createElement } from 'react';

import { mobileApiOrigin, resolveApiAssetUrl } from '@/lib/api-client';

// Use the original document in browser previews as well as native WebView.
export function InAppWebPage({ path, title }: { path: string; title: string }) {
  const locale = useLocale();
  const page = new URL(resolveApiAssetUrl(path) ?? `${mobileApiOrigin}${path}`);
  if (page.origin === new URL(mobileApiOrigin).origin) page.searchParams.set('lang', locale);
  const uri = page.href;

  const copyText = useCopy();
  return createElement('iframe', {
    src: uri,
    title: copyText(title),
    style: { border: 0, display: 'block', flex: 1, height: '100%', width: '100%' },
  });
}
