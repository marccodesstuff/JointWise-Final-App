import { ID, Models } from 'appwrite';
import { account, databases } from './client';
import { appwriteConfig } from './config';

function isDatabaseNotFoundError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || '').toString().toLowerCase();
  if (msg.includes('database not found') || msg.includes('project with the requested id could not be found')) return true;
  return false;
}

function isNetworkOrCorsError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || '').toString().toLowerCase();
  return msg.includes('failed to fetch') || msg.includes('network') || msg.includes('cors') || msg.includes('access-control') || msg.includes('origin') || msg.includes('401') || msg.includes('403');
}

export interface User extends Models.User<Models.Preferences> {
  name: string;
  email: string;
  role?: string;
  department?: string;
  licenseNumber?: string;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  name: string;
  role?: string;
  department?: string;
  licenseNumber?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

class AuthService {
  // Create new user account
  async createAccount({ email, password, name, role, department, licenseNumber }: CreateUserRequest): Promise<User> {
    try {
      const newAccount = await account.create(ID.unique(), email, password, name);
      
      if (!newAccount) throw new Error('Account creation failed');

      // Create user profile in database
      try {
        await databases.createDocument(
          appwriteConfig.databaseId,
          appwriteConfig.usersCollectionId,
          ID.unique(),
          {
            userId: newAccount.$id,
            name,
            email,
            role: role || 'doctor',
            department: department || 'radiology',
            licenseNumber: licenseNumber || '',
            createdAt: new Date().toISOString(),
            isActive: true
          }
        );
      } catch (dbErr) {
        // Don't block account creation if the DB/profile can't be created (dev resilience)
        console.warn('Could not create user profile in Appwrite database:', dbErr);
        if (!isDatabaseNotFoundError(dbErr) && !isNetworkOrCorsError(dbErr)) {
          // If it's some other error, surface it
          throw dbErr;
        }
      }

      return newAccount as User;
    } catch (error) {
      console.error('Error creating account:', error);
      throw error;
    }
  }

  // Sign in user
  async signIn({ email, password }: LoginRequest): Promise<Models.Session> {
    try {
      const session = await account.createEmailPasswordSession(email, password);
      return session;
    } catch (error) {
      console.error('Error signing in:', error);
      throw error;
    }
  }

  // Get current user
  async getCurrentUser(): Promise<User | null> {
    try {
      const currentAccount = await account.get();
      if (!currentAccount) return null;

      // Get user profile from database
      try {
        const userProfile = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.usersCollectionId,
          [
            `userId="${currentAccount.$id}"`
          ]
        );

        if (userProfile.documents.length > 0) {
          const profile = userProfile.documents[0];
          return {
            ...currentAccount,
            role: profile.role,
            department: profile.department,
            licenseNumber: profile.licenseNumber
          } as User;
        }

        return currentAccount as User;
      } catch (dbErr) {
        console.warn('Unable to read user profile from Appwrite database:', dbErr);
        if (isDatabaseNotFoundError(dbErr) || isNetworkOrCorsError(dbErr)) {
          // Return account object so UI can proceed using minimal info
          return currentAccount as User;
        }
        // Unknown DB error - log and return null
        console.error('Unexpected error reading user profile:', dbErr);
        return currentAccount as User;
      }
    } catch (error) {
      console.error('Error getting current user:', error);
      return null;
    }
  }

  // Sign out user
  async signOut(): Promise<void> {
    try {
      await account.deleteSession('current');
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  }

  // Get current session
  async getCurrentSession(): Promise<Models.Session | null> {
    try {
      return await account.getSession('current');
    } catch (error) {
      return null;
    }
  }

  // Update user profile
  async updateProfile(userId: string, updates: Partial<CreateUserRequest>): Promise<void> {
    try {
      if (updates.name) {
        await account.updateName(updates.name);
      }

      if (updates.email) {
        await account.updateEmail(updates.email, updates.password || '');
      }

      // Update profile in database (best-effort)
      try {
        const userProfile = await databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.usersCollectionId,
          [`userId="${userId}"`]
        );

        if (userProfile.documents.length > 0) {
          await databases.updateDocument(
            appwriteConfig.databaseId,
            appwriteConfig.usersCollectionId,
            userProfile.documents[0].$id,
            {
              name: updates.name,
              role: updates.role,
              department: updates.department,
              licenseNumber: updates.licenseNumber,
              updatedAt: new Date().toISOString()
            }
          );
        }
      } catch (dbErr) {
        console.warn('Unable to update user profile in Appwrite database:', dbErr);
        if (!isDatabaseNotFoundError(dbErr) && !isNetworkOrCorsError(dbErr)) {
          throw dbErr;
        }
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  }

  // Reset password
  async resetPassword(email: string): Promise<void> {
    try {
      await account.createRecovery(email, `${window.location.origin}/reset-password`);
    } catch (error) {
      console.error('Error resetting password:', error);
      throw error;
    }
  }

  // Verify email
  async verifyEmail(userId: string, secret: string): Promise<void> {
    try {
      await account.updateVerification(userId, secret);
    } catch (error) {
      console.error('Error verifying email:', error);
      throw error;
    }
  }
}

export const authService = new AuthService();