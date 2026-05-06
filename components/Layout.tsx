'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '../lib/utils';
import {
  LayoutDashboard,
  FileText,
  Upload,
  Settings,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const userId = (user as any)?.$id || null;

  const sidebarItems = [
    { icon: LayoutDashboard, label: 'Dashboard', path: userId ? `/${userId}/dashboard` : `/dashboard` },
    { icon: FileText, label: 'Patient Record', path: userId ? `/${userId}/patient-record` : `/patient-record` },
    { icon: Upload, label: 'Upload Study', path: userId ? `/${userId}/upload-study` : `/upload-study` },
    { icon: Settings, label: 'Settings', path: userId ? `/${userId}/settings` : `/settings` },
  ];

  const handleLogout = () => {
    logout();
    router.push('/dashboard');
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <div className="w-64 medical-sidebar flex flex-col">
        {/* Logo/Brand */}
        <div className="p-6">
          <div className="flex items-center space-x-2 text-white">
            <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
              <div className="w-4 h-4 bg-white rounded-sm"></div>
            </div>
            <span className="text-xl font-semibold">JointWise</span>
          </div>
        </div>


        {/* Navigation */}
        <nav className="flex-1 px-4">
          <ul className="space-y-2">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname?.startsWith(item.path) || false;
              
              return (
                <li key={item.path}>
                  <Link
                    href={item.path}
                    className={cn(
                      "flex items-center space-x-3 px-4 py-3 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors",
                      isActive && "bg-white/20 text-white"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Logout removed per request */}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
