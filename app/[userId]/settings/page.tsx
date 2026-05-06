'use client';

import React from "react";

interface SettingsProps {
  params: { userId: string };
}

export default function Settings({ params }: SettingsProps) {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application preferences</p>
      </div>

      <div className="bg-card p-8 rounded-lg border border-border text-center">
        <p className="text-muted-foreground">Settings page - Implementation pending</p>
      </div>
    </div>
  );
}