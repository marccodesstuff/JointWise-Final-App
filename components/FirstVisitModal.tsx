"use client";
import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

const ReactMarkdown = dynamic(() => import('react-markdown'), { ssr: false });

interface FirstVisitModalProps {
  markdownPath?: string;
}

const MODAL_KEY = 'jointwise_modal_accepted';

const FirstVisitModal: React.FC<FirstVisitModalProps> = ({ markdownPath = '/modal-content.md' }) => {
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const accepted = localStorage.getItem(MODAL_KEY);
      if (!accepted) setOpen(true);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(markdownPath, { cache: 'no-store' });
        if (!res.ok) throw new Error(`Failed to load modal content: ${res.status}`);
        const text = await res.text();
        setContent(text);
      } catch (err) {
        setContent('# Welcome to JointWise\n\nSorry, we could not load the help content at this time.');
      }
    };
    load();
  }, [markdownPath]);

  const handleAccept = () => {
    localStorage.setItem(MODAL_KEY, 'yes');
    setOpen(false);
  };
  const handleCancel = () => {
    // Try to close the current tab. Browsers may block closing tabs not opened by script.
    // Use a fallback navigation to a blank page if close is blocked.
    try {
      // Some browsers require opening self to allow closing
      window.open('', '_self');
      window.close();
      // If the tab didn't close (close is blocked), navigate away after a short delay.
      setTimeout(() => {
        // SAFETY: navigate to about:blank as a fallback
        window.location.href = 'about:blank';
      }, 200);
    } catch (e) {
      window.location.href = 'about:blank';
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60">
      <div className="bg-white rounded-lg shadow-lg max-w-lg w-full p-6">
        <div className="prose max-w-none mb-6">
          <ReactMarkdown>{content}</ReactMarkdown>
        </div>
        <div className="flex justify-end gap-4">
          <button
            className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-gray-800"
            onClick={handleCancel}
          >
            Cancel
          </button>
          <button
            className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white"
            onClick={handleAccept}
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
};

export default FirstVisitModal;
