'use client';

/** /app/announcements/:id — readable detail view; desk roles also get actions. */
import * as React from 'react';
import { AnnouncementDetail } from '@/components/portal/content/AnnouncementDetail';

export default function AnnouncementPage({ params }: { params: { id: string } }) {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <AnnouncementDetail id={params.id} />
    </div>
  );
}
