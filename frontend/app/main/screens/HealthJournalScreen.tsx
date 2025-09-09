import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  Platform,
  Image,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { storageService, type JournalEntry } from '../../services/storage';
import uuid from 'react-native-uuid';

interface HealthJournalScreenProps {
  userId: string;
}

const moodEmojis = {
  'great': '😄',
  'good': '🙂',
  'okay': '😐',
  'bad': '😕',
  'terrible': '😣'
};

export default function HealthJournalScreen({ userId }: HealthJournalScreenProps) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [todayEntry, setTodayEntry] = useState<JournalEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Form states for today's entry
  const [symptoms, setSymptoms] = useState('');
  const [notes, setNotes] = useState('');
  const [mood, setMood] = useState<'great' | 'good' | 'okay' | 'bad' | 'terrible'>('okay');
  const [painLevel, setPainLevel] = useState(0);
  const [sleepHours, setSleepHours] = useState(0);
  const [medicationsTaken, setMedicationsTaken] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [sharedWithDoctor, setSharedWithDoctor] = useState(false);

  const today = new Date().toISOString().split('T')[0];

  useFocusEffect(
    useCallback(() => {
      loadJournalEntries();
    }, [])
  );

  const loadJournalEntries = async () => {
    try {
      // Load all entries for the user
      const allEntries = await storageService.getJournalEntries(userId);
      setEntries(allEntries.sort((a, b) => b.date.localeCompare(a.date)));

      
      
      if (todayEntry) {
        setTodayEntry(todayEntry);
        setSymptoms(todayEntry.symptoms.join(', '));
        setNotes(todayEntry.notes);
        setPainLevel(todayEntry.pain_level || 0);
        setSleepHours(todayEntry.sleep_hours || 0);
        setMood(todayEntry.mood);
        setMedicationsTaken(todayEntry.medications_taken);
        setPhotos(todayEntry.photos || []);
        setSharedWithDoctor(todayEntry.shared_with_doctor);
      } else {
        setTodayEntry(null);
        resetForm();
      }
    } catch (error) {
      console.error('Error loading journal entries:', error);
      Alert.alert('Error', 'Failed to load journal entries');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const resetForm = () => {
    setSymptoms('');
    setNotes('');
    setMood('okay');
    setPainLevel(0);
    setSleepHours(0);
    setMedicationsTaken([]);
    setPhotos([]);
    setSharedWithDoctor(false);
  };

  const saveJournalEntry = async () => {
    if (!symptoms.trim() && !notes.trim()) {
      Alert.alert('Error', 'Please enter at least symptoms or notes');
      return;
    }

    try {
      const entry: JournalEntry = {
        id: todayEntry?.id || uuid.v4().toString(),
        user_id: userId,
        date: today,
        symptoms: symptoms.split(',').map(s => s.trim()).filter(Boolean),
        notes: notes.trim(),
        mood,
        pain_level: painLevel,
        sleep_hours: sleepHours,
        medications_taken: medicationsTaken,
        photos,
        shared_with_doctor: sharedWithDoctor,
        created_at: todayEntry?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      await storageService.saveJournalEntry(entry);
      await loadJournalEntries();
      setIsEditing(false);
      Alert.alert('Success', 'Journal entry saved successfully');
    } catch (error) {
      console.error('Error saving journal entry:', error);
      Alert.alert('Error', 'Failed to save journal entry');
    }
  };

  const handlePhotoUpload = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant permission to access your photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setPhotos([...photos, result.assets[0].base64]);
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      Alert.alert('Error', 'Failed to upload photo');
    }
  };

  const renderJournalEntry = (entry: JournalEntry) => {
    return (
      <View style={styles.entryCard} key={entry.id}>
        <View style={styles.entryHeader}>
          <Text style={styles.entryDate}>{new Date(entry.date).toLocaleDateString()}</Text>
          <Text style={styles.entryMood}>{moodEmojis[entry.mood]}</Text>
        </View>

        {entry.symptoms.length > 0 && (
          <View style={styles.entrySection}>
            <Text style={styles.entrySectionTitle}>Symptoms:</Text>
            <Text style={styles.entrySectionText}>{entry.symptoms.join(', ')}</Text>
          </View>
        )}

        {entry.notes && (
          <View style={styles.entrySection}>
            <Text style={styles.entrySectionTitle}>Notes:</Text>
            <Text style={styles.entrySectionText}>{entry.notes}</Text>
          </View>
        )}

        <View style={styles.entryStats}>
          {entry.sleep_hours !== undefined && (
            <View style={styles.statItem}>
              <Ionicons name="bed" size={20} color="#666" />
              <Text style={styles.statText}>{entry.sleep_hours}h sleep</Text>
            </View>
          )}
          {entry.pain_level !== undefined && (
            <View style={styles.statItem}>
              <Ionicons name="fitness" size={20} color="#666" />
              <Text style={styles.statText}>Pain: {entry.pain_level}/10</Text>
            </View>
          )}
        </View>

        {entry.photos && entry.photos.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoScroll}>
            {entry.photos.map((photo, index) => (
              <Image
                key={index}
                source={{ uri: `data:image/jpeg;base64,${photo}` }}
                style={styles.entryPhoto}
              />
            ))}
          </ScrollView>
        )}

        {entry.shared_with_doctor && (
          <View style={styles.sharedBadge}>
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <Text style={styles.sharedText}>Shared with doctor</Text>
          </View>
        )}
      </View>
    );
  };

  const renderEditForm = () => {
    return (
      <View style={styles.formContainer}>
        <View style={styles.formSection}>
          <Text style={styles.formLabel}>How are you feeling?</Text>
          <View style={styles.moodSelector}>
            {Object.entries(moodEmojis).map(([moodKey, emoji]) => (
              <TouchableOpacity
                key={moodKey}
                style={[
                  styles.moodButton,
                  mood === moodKey && styles.selectedMoodButton,
                ]}
                onPress={() => setMood(moodKey as typeof mood)}
              >
                <Text style={styles.moodEmoji}>{emoji}</Text>
                <Text style={[
                  styles.moodButtonText,
                  mood === moodKey && styles.selectedMoodButtonText,
                ]}>
                  {moodKey.charAt(0).toUpperCase() + moodKey.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Symptoms (comma-separated)</Text>
          <TextInput
            style={styles.input}
            value={symptoms}
            onChangeText={setSymptoms}
            placeholder="Enter any symptoms..."
            multiline
          />
        </View>

        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Notes</Text>
          <TextInput
            style={[styles.input, styles.notesInput]}
            value={notes}
            onChangeText={setNotes}
            placeholder="How are you feeling today?"
            multiline
          />
        </View>

        <View style={styles.formRow}>
          <View style={styles.formHalf}>
            <Text style={styles.formLabel}>Sleep (hours)</Text>
            <TextInput
              style={styles.input}
              value={sleepHours.toString()}
              onChangeText={(text) => setSleepHours(parseInt(text) || 0)}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.formHalf}>
            <Text style={styles.formLabel}>Pain Level (0-10)</Text>
            <TextInput
              style={styles.input}
              value={painLevel.toString()}
              onChangeText={(text) => setPainLevel(parseInt(text) || 0)}
              keyboardType="numeric"
            />
          </View>
        </View>

        <View style={styles.formSection}>
          <TouchableOpacity style={styles.photoButton} onPress={handlePhotoUpload}>
            <Ionicons name="camera" size={24} color="#fff" />
            <Text style={styles.photoButtonText}>Add Photo</Text>
          </TouchableOpacity>

          {photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.photoScroll}>
              {photos.map((photo, index) => (
                <Image
                  key={index}
                  source={{ uri: `data:image/jpeg;base64,${photo}` }}
                  style={styles.photoPreview}
                />
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.formSection}>
          <View style={styles.shareToggleContainer}>
            <Text style={styles.formLabel}>Share with Doctor</Text>
            <Switch
              value={sharedWithDoctor}
              onValueChange={(value) => {
                setSharedWithDoctor(value);
              }}
              trackColor={{ false: "#E0E0E0", true: "#4A90E2" }}
              thumbColor={sharedWithDoctor ? "#fff" : "#fff"}
            />
          </View>
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={styles.saveButton} onPress={saveJournalEntry}>
            <Text style={styles.saveButtonText}>Save Entry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadJournalEntries} />}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Health Journal</Text>
          {!isEditing && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setIsEditing(true)}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {isEditing ? (
          renderEditForm()
        ) : (
          <View style={styles.entriesList}>
            {entries.map(renderJournalEntry)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  addButton: {
    backgroundColor: '#4A90E2',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  formSection: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  notesInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  formRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  formHalf: {
    flex: 1,
  },
  moodSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  moodButton: {
    flex: 1,
    minWidth: 60,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  selectedMoodButton: {
    backgroundColor: '#E3F2FD',
    borderColor: '#4A90E2',
  },
  moodEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  moodButtonText: {
    fontSize: 12,
    color: '#666',
  },
  selectedMoodButtonText: {
    color: '#4A90E2',
    fontWeight: 'bold',
  },
  photoButton: {
    backgroundColor: '#4A90E2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  photoButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  photoScroll: {
    marginTop: 12,
  },
  photoPreview: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 8,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  shareToggleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  entriesList: {
    gap: 16,
  },
  entryCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 16,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  entryDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  entryMood: {
    fontSize: 24,
  },
  entrySection: {
    marginBottom: 12,
  },
  entrySectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  entrySectionText: {
    fontSize: 16,
    color: '#333',
  },
  entryStats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
  entryPhoto: {
    width: 100,
    height: 100,
    borderRadius: 8,
    marginRight: 8,
  },
  sharedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 12,
  },
  sharedText: {
    fontSize: 14,
    color: '#4CAF50',
  },
});
