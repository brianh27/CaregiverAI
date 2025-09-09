/**
 * Storage Service for the Caregiver App
 * This module handles all local data persistence using AsyncStorage
 * It provides methods for managing user profiles, medications, logs, and health journal entries
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// Storage Keys - Constants for AsyncStorage key names to avoid typos and maintain consistency
const STORAGE_KEYS = {
  USER_PROFILE: 'user_profile',
  MEDICATIONS: 'medications',
  MEDICATION_LOGS: 'medication_logs',
  HEALTH_JOURNAL: 'health_journal',
};

// Types
export interface UserProfile {
  id: string;
  name: string;
  age: number;
  phone_number: string;
  profile_photo?: string;
  emergency_contact: { name: string; phone: string };
  caregiver_contact: { name: string; phone: string };
  doctor_contact: { name: string; phone: string };
  appearance_mode: string;
  reminder_tone: string;
  notification_preferences: { [key: string]: boolean };
  fitbit_connected: boolean;
  apple_watch_connected: boolean;
  created_at: string;
  onboarding_completed: boolean;
}

export interface Medication {
  id: string;
  user_id: string;
  name: string;
  dosage: string;  // e.g., "50mg", "2 tablets", etc.
  directions: string;
  frequency: 'daily' | 'two_days' | 'three_days';
  time_slots: string[];
  flexibility_window: number; // in minutes
  
  updated_at: string;
  total_pills?: number;
  remaining_pills?: number;
  refill_info?: {
    pharmacy_name?: string;
    address?: string;
    refill_date?: string;
  };
  prescription_image?: string;
  created_at: string;
  is_active: boolean;
}

/**
 * Interface for Health Journal Entries
 * Defines the structure of journal entries that users can create to track their health
 */
export interface JournalEntry {
  id: string;                    // Unique identifier for the entry
  date: string;                  // Date of the journal entry (YYYY-MM-DD format)
  mood: 'great' | 'good' | 'okay' | 'bad' | 'terrible';  // User's mood for the day
  symptoms: string[];            // Array of symptoms reported
  notes: string;                 // Free-form text notes
  medications_taken: string[];   // List of medications taken
  sleep_hours?: number;          // Hours of sleep (optional)
  pain_level?: number;          // Pain level on scale 0-10 (optional)
  photos?: string[];            // Array of base64-encoded photos (optional)
  shared_with_doctor: boolean;   // Whether entry has been shared with doctor
  created_at: string;           // Timestamp when entry was created
  updated_at: string;           // Timestamp of last update
  user_id: string;              // ID of the user who created the entry
}

export interface MedicationLog {
  id: string;
  medication_id: string;
  scheduled_time: string;
  status: string;
  taken_at?: string;
}

// Storage Service
class StorageService {
  /**
   * Constructor initializes the storage service
   * Calls initializeStorage to ensure all required storage keys are set up
   */
  constructor() {
    this.initializeStorage();
  }

  /**
   * Saves a new medication or updates an existing one
   * @param medication The medication to save
   */

  /**
   * Initializes AsyncStorage with empty arrays for all collections
   * This ensures we don't get null when trying to read data for the first time
   * @private
   */
  private async initializeStorage() {
    try {
      // Define all storage keys that should contain arrays
      const keys = [
        STORAGE_KEYS.MEDICATIONS,
        STORAGE_KEYS.MEDICATION_LOGS,
        STORAGE_KEYS.HEALTH_JOURNAL
      ];

      // Initialize each key with an empty array if it doesn't exist
      for (const key of keys) {
        const value = await AsyncStorage.getItem(key);
        if (value === null) {
          await AsyncStorage.setItem(key, JSON.stringify([]));
        }
      }
    } catch (error) {
      console.error('Error initializing storage:', error);
    }
  }
  // User Profile
  async saveUserProfile(profile: UserProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
    } catch (error) {
      console.error('Error saving user profile:', error);
      throw error;
    }
  }

  async getUserProfile(): Promise<UserProfile | null> {
    try {
      const profile = await AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE);
      return profile ? JSON.parse(profile) : null;
    } catch (error) {
      console.error('Error getting user profile:', error);
      throw error;
    }
  }

  // Medications
  async saveMedication(medication: Medication): Promise<void> {
    console.log('saving')
    try {
        const medications = await this.getMedications();
        medications.push(medication);
      

      await AsyncStorage.setItem(STORAGE_KEYS.MEDICATIONS, JSON.stringify(medications));
    } catch (error) {
      console.error('Error saving medication:', error);
      throw error;
    }
  }

  async getMedications(): Promise<Medication[]> {
    try {
      const medications = await AsyncStorage.getItem(STORAGE_KEYS.MEDICATIONS);
      return medications ? JSON.parse(medications) : [];
    } catch (error) {
      console.error('Error getting medications:', error);
      throw error;
    }
  }

  async deleteMedication(medicationId: string): Promise<void> {
    try {
      const medications = await this.getMedications();
      const updatedMedications = medications.filter(m => m.id !== medicationId);
      await AsyncStorage.setItem(STORAGE_KEYS.MEDICATIONS, JSON.stringify(updatedMedications));
    } catch (error) {
      console.error('Error deleting medication:', error);
      throw error;
    }
  }

  // Medication Logs
  async saveMedicationLog(log: MedicationLog): Promise<void> {
    console.log('SAVING...')
    try {
      const logs = await this.getMedicationLogs();
      const existingIndex = logs.findIndex(l => l.id === log.id);
      
      if (existingIndex >= 0) {
        logs[existingIndex] = log;
      } else {
        logs.push(log);
      }
      console.log(logs)
      await AsyncStorage.setItem(STORAGE_KEYS.MEDICATION_LOGS, JSON.stringify(logs));
    } catch (error) {
      console.error('Error saving medication log:', error);
      throw error;
    }
  }

  async getMedicationLogs(): Promise<MedicationLog[]> {
    try {
      const logs = await AsyncStorage.getItem(STORAGE_KEYS.MEDICATION_LOGS);
      return logs ? JSON.parse(logs) : [];
    } catch (error) {
      console.error('Error getting medication logs:', error);
      throw error;
    }
  }

  /**
   * Health Journal Methods
   * These methods handle saving and retrieving health journal entries
   */

  /**
   * Saves a journal entry to storage. If an entry with the same ID exists,
   * it will be updated. Otherwise, a new entry will be created.
   * 
   * @param entry - The journal entry to save
   * @throws Error if saving fails
   */
  async saveJournalEntry(entry: JournalEntry): Promise<void> {
    try {
      // Get existing entries
      const entries = await this.getJournalEntries();
      
      // Find if an entry with this ID already exists
      const existingIndex = entries.findIndex(e => e.id === entry.id);
      
      if (existingIndex >= 0) {
        // Update existing entry
        entries[existingIndex] = {
          ...entry,
          updated_at: new Date().toISOString()
        };
      } else {
        // Add new entry
        entries.push({
          ...entry,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      }

      // Save to AsyncStorage
      await AsyncStorage.setItem(STORAGE_KEYS.HEALTH_JOURNAL, JSON.stringify(entries));
    } catch (error) {
      console.error('Error saving journal entry:', error);
      throw error;
    }
  }

  /**
   * Retrieves all journal entries from storage
   * 
   * @param userId - Optional user ID to filter entries for a specific user
   * @returns Array of journal entries, sorted by date (newest first)
   * @throws Error if retrieval fails
   */
  async getJournalEntries(userId?: string): Promise<JournalEntry[]> {
    try {
      // Get all entries from storage
      const entries = await AsyncStorage.getItem(STORAGE_KEYS.HEALTH_JOURNAL);
      const parsedEntries = entries ? JSON.parse(entries) : [];
      
      // If userId is provided, filter entries for that user
      // Otherwise return all entries
      const filteredEntries = userId 
        ? parsedEntries.filter((entry: JournalEntry) => entry.user_id === userId)
        : parsedEntries;

      // Sort entries by date, newest first
      return filteredEntries.sort((a: JournalEntry, b: JournalEntry) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    } catch (error) {
      console.error('Error getting journal entries:', error);
      throw error;
    }
  }


  // Dashboard Data
  async getDashboardData(userId: string) {
    try {
      const [profile, medications, allLogs] = await Promise.all([
        this.getUserProfile(),
        this.getMedications(),
        this.getMedicationLogs(),
      ]);

      // Filter medications and logs for the current user
      const userMedications = medications.filter(m => m.user_id === userId);
      const today = new Date().toISOString().split('T')[0];
      

      // Calculate streak and total pills taken
      const sortedLogs = allLogs
        .filter(log => log.status === 'taken')
        .sort((a, b) => new Date(b.taken_at!).getTime() - new Date(a.taken_at!).getTime());

      const streak = this.calculateStreak(sortedLogs);
      const total_pills_taken = sortedLogs.length;

      return {
        user_profile: profile,
        medications: userMedications,
        allLogs: allLogs,
        streak,
        total_pills_taken,
        today_date: today,
      };
    } catch (error) {
      console.error('Error getting dashboard data:', error);
      throw error;
    }
  }

  private calculateStreak(sortedLogs: MedicationLog[]): number {
    if (sortedLogs.length === 0) return 0;

    let streak = 1;
    let currentDate = new Date(sortedLogs[0].taken_at!).toISOString().split('T')[0];
    
    for (let i = 1; i < sortedLogs.length; i++) {
      const logDate = new Date(sortedLogs[i].taken_at!).toISOString().split('T')[0];
      
      if (this.isConsecutiveDay(currentDate, logDate)) {
        streak++;
        currentDate = logDate;
      } else {
        break;
      }
    }

    return streak;
  }

  private isConsecutiveDay(date1: string, date2: string): boolean {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const diffTime = Math.abs(d1.getTime() - d2.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 1;
  }

  // Clear all data (useful for logout/reset)
  async clearAllData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.USER_PROFILE,
        STORAGE_KEYS.MEDICATIONS,
        STORAGE_KEYS.MEDICATION_LOGS,
      ]);
    } catch (error) {
      console.error('Error clearing all data:', error);
      throw error;
    }
  }
}

export const storageService = new StorageService();
