"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

// Demo auth provider (no Appwrite account). Exposes the same interface used across the app.
export interface DemoUser {
  $id: string;
  email: string;
  name?: string;
}

interface AuthContextType {
  user: DemoUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, name?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<any>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Seed demo user for dev convenience; in production you'll wire real auth.
    const seed = async () => {
      setIsLoading(true);
      setUser({ $id: "demo-user", email: "demo@jointwise.com", name: "Demo User" });
      setIsLoading(false);
    };

    seed();
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    // Accept any credentials in demo mode
    setUser({ $id: "demo-user", email, name: email.split("@")[0] });
    setIsLoading(false);
    return true;
  };

  const signup = async (email: string, password: string, name?: string) => {
    setIsLoading(true);
    setUser({ $id: "demo-user", email, name });
    setIsLoading(false);
    return true;
  };

  const logout = async () => {
    setUser(null);
  };

  const updateProfile = async (updates: Partial<any>) => {
    if (!user) throw new Error("No user logged in");
    setUser({ ...user, ...updates });
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, login, signup, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
