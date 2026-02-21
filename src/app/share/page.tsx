'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

function ShareHandler() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState('Processing share...');

  useEffect(() => {
    const title = searchParams.get('title') || '';
    const text = searchParams.get('text') || '';
    const url = searchParams.get('url') || '';

    // Handle incoming share
    async function handleShare() {
      const finalUrl = url || (text.includes('http') ? text : '');
      const finalTitle = title || (text && !text.includes('http') ? text : 'Shared from Phone');

      if (!finalUrl && !text) {
        setStatus('Nothing to save.');
        setTimeout(() => router.push('/'), 2000);
        return;
      }

      setStatus('Saving to your Mind...');

      const { error } = await supabase.from('items').insert([
        {
          title: finalTitle,
          url: finalUrl,
          content: text,
          type: finalUrl ? 'link' : 'note',
          date: new Date().toISOString(),
          pinned: false
        }
      ]);

      if (error) {
        console.error('Save error:', error);
        setStatus('Error saving. Try again.');
      } else {
        setStatus('Saved successfully!');
        setTimeout(() => router.push('/'), 1000);
      }
    }

    handleShare();
  }, [searchParams, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 text-center">
      <div className="w-16 h-16 bg-black rounded-full mb-6 animate-pulse flex items-center justify-center">
        <img src="/logo.png" className="w-8 h-8 invert" alt="LocalMind" />
      </div>
      <h1 className="font-serif text-2xl mb-2">{status}</h1>
      <p className="text-gray-400 text-sm">You can close this window after it finishes.</p>
    </div>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen">Loading...</div>}>
      <ShareHandler />
    </Suspense>
  );
}
