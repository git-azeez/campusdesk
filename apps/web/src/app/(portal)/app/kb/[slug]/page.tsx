'use client';

/** /app/kb/:slug — article rendered through the safe PlainBody renderer. */
import * as React from 'react';
import { useSession } from '@/lib/auth/session';
import { KbArticleView } from '@/components/portal/content/KbArticleView';

export default function KbArticlePage({ params }: { params: { slug: string } }) {
  const { user } = useSession();

  return (
    <div className="mx-auto w-full max-w-3xl">
      <KbArticleView slug={decodeURIComponent(params.slug)} role={user?.role} />
    </div>
  );
}
