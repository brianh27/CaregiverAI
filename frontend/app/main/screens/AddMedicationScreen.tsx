import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Alert,
  Modal,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import DropDownPicker from 'react-native-dropdown-picker';
import Slider from '@react-native-community/slider';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { storageService } from '../../services/storage';
import { analyzePrescriptionImage } from '../../services/openai';
import uuid from 'react-native-uuid';


type RootStackParamList = {
  Home: undefined;
  AddMedication: undefined;
};

type AddMedicationScreenProps = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AddMedication'>;
  userId: string;
};

export default function AddMedicationScreen({ navigation, userId }: AddMedicationScreenProps) {
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [directions, setDirections] = useState('');
  const [open, setOpen] = useState(false);
  const [frequency, setFrequency] = useState('daily');
  const [items, setItems] = useState([
    {label: 'Every day', value: '1'},
    {label: 'Every two days', value: '2'},
    {label: 'Every three days', value: '3'}
  ]);
  const [times, setTimes] = useState<string[]>(['12:00']);
  const [flexibility, setFlexibility] = useState(15); // minutes
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedTimeIndex, setSelectedTimeIndex] = useState(0);
  const [selectedHour, setSelectedHour] = useState(12);
  const [selectedMinute, setSelectedMinute] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState('AM');
  const [showCamera, setShowCamera] = useState(false);
  const [prescriptionImage, setPrescriptionImage] = useState<string | null>(null);

  const formatTime = (timeStr: string) => {
    const [hours, minutes] = timeStr.split(':');
    const period = Number(hours) >= 12 ? 'PM' : 'AM';
    const hour12 = Number(hours) % 12 || 12;
    return `${hour12}:${minutes.padStart(2, '0')} ${period}`;
  };

  const handleTimeConfirm = () => {
    const hours24 = selectedPeriod === 'PM' && selectedHour !== 12 
      ? selectedHour + 12 
      : (selectedPeriod === 'AM' && selectedHour === 12 ? 0 : selectedHour);
    
    const newTime = `${hours24.toString().padStart(2, '0')}:${selectedMinute.toString().padStart(2, '0')}`;
    const updatedTimes = [...times];
    updatedTimes[selectedTimeIndex] = newTime;
    setTimes(updatedTimes);
    setShowTimePicker(false);
  };

  const handleTimePress = (index: number) => {
    const timeStr = times[index];
    const [hours, minutes] = timeStr.split(':');
    const hour24 = parseInt(hours);
    const hour12 = hour24 % 12 || 12;
    const period = hour24 >= 12 ? 'PM' : 'AM';
    
    setSelectedHour(hour12);
    setSelectedMinute(parseInt(minutes));
    setSelectedPeriod(period);
    setSelectedTimeIndex(index);
    setShowTimePicker(true);
  };

  const addTimeSlot = () => {
    setTimes([...times, '12:00']);
  };

  const removeTimeSlot = (index: number) => {
    setTimes(times.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    console.log('save')
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a medication name');
      return;
    }

    if (!dosage.trim()) {
      Alert.alert('Error', 'Please enter the medication dosage');
      return;
    }

    if (!directions.trim()) {
      Alert.alert('Error', 'Please enter medication directions');
      return;
    }
    console.log('saving attempt')
    try {
      const newMedication = {
        id: uuid.v4().toString(),
        log_id: uuid.v4().toString(),
        user_id: userId,
        name: name.trim(),
        dosage: dosage.trim(),
        directions: directions.trim(),
        frequency: frequency as 'daily' | 'two_days' | 'three_days',
        time_slots: times,
        flexibility_window: flexibility,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        total_pills: 0,
        remaining_pills: 0
      };

      await storageService.saveMedication(newMedication);
      navigation.goBack();
    } catch (error) {
      console.error('Error saving medication:', error);
      Alert.alert('Error', 'Failed to save medication. Please try again.');
    }
  };

  const [analyzing, setAnalyzing] = useState(false);

  const handleScanPrescription = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera permission is required to scan prescriptions');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0].uri && result.assets[0].base64) {
        setPrescriptionImage(result.assets[0].uri);
        setAnalyzing(true);
        
        try {
          // Analyze the prescription using OpenAI Vision
          const analysis = await analyzePrescriptionImage(result.assets[0].base64);
          
          // Update form with analysis results
          setName(analysis.name);
          setDosage(analysis.dosage);
          setDirections(analysis.directions);
          setFrequency(analysis.frequency);
          setTimes(analysis.times);
          setFlexibility(analysis.flexibility);

          Alert.alert(
            'Prescription Scanned',
            'The prescription details have been automatically filled. Please review and adjust if needed.'
          );
        } catch (error) {
          console.error('Error analyzing prescription:', error);
          Alert.alert(
            'Analysis Error',
            'Failed to analyze the prescription. Please fill in the details manually.'
          );
        } finally {
          setAnalyzing(false);
        }
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
      setAnalyzing(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Please Fill Out Medication Information</Text>
      </View>

      <ScrollView style={styles.content}>
        <TouchableOpacity
          style={[styles.scanButton, analyzing && styles.scanButtonDisabled]}
          onPress={handleScanPrescription}
          disabled={analyzing}
        >
          {analyzing ? (
            <>
              <ActivityIndicator color="#fff" size="small" style={{ marginRight: 8 }} />
              <Text style={styles.scanButtonText}>Analyzing Prescription...</Text>
            </>
          ) : (
            <>
              <Ionicons name="camera" size={24} color="#fff" />
              <Text style={styles.scanButtonText}>Scan Prescription</Text>
            </>
          )}
        </TouchableOpacity>

        {prescriptionImage && (
          <View style={styles.prescriptionPreview}>
            <Image 
              source={{ uri: prescriptionImage }} 
              style={styles.prescriptionImage} 
            />
            <TouchableOpacity 
              style={styles.removeImageButton}
              onPress={() => setPrescriptionImage(null)}
            >
              <Ionicons name="close-circle" size={24} color="#FF4444" />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.formGroup}>
          <Text style={styles.label}>Medication Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter medication name"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Dosage</Text>
          <TextInput
            style={styles.input}
            value={dosage}
            onChangeText={setDosage}
            placeholder="Enter dosage (e.g., 50mg, 2 tablets)"
          />

          <Text style={styles.label}>Directions</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            value={directions}
            onChangeText={setDirections}
            placeholder="How to take this medication"
            multiline
            numberOfLines={4}
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>Frequency</Text>
          <DropDownPicker
              open={open}
              value={frequency}
              items={items}
              setOpen={setOpen}
              setValue={setFrequency}
              setItems={setItems}
            />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.label, { fontSize: 18, fontWeight: 'bold', color: '#4A90E2', letterSpacing: 0.5 }]}>
            Times to Take
          </Text>
          {times.map((time, index) => (
            <View key={index} style={styles.timeSlot}>
              <TouchableOpacity
          style={[styles.timeButton, { borderColor: '#4A90E2', borderWidth: 2 }]}
          onPress={() => handleTimePress(index)}
              >
          <Text style={[styles.timeText, { color: '#4A90E2', fontWeight: 'bold', fontSize: 18 }]}>
            {formatTime(time)}
          </Text>
              </TouchableOpacity>
              {times.length > 1 && (
          <TouchableOpacity
            style={styles.removeButton}
            onPress={() => removeTimeSlot(index)}
          >
            <Ionicons name="close-circle" size={24} color="#FF6B6B" />
          </TouchableOpacity>
              )}
            </View>
          ))}
          
          <TouchableOpacity
            style={styles.addTimeButton}
            onPress={addTimeSlot}
          >
            <Ionicons name="add" size={24} color="#4A90E2" />
            <Text style={styles.addTimeText}>Add Time</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.label}>
            Flexibility Window: {flexibility} minutes ({(flexibility / 60).toFixed(1)} hours)
          </Text>
          <Slider
            style={styles.slider}
            minimumValue={0}
            maximumValue={480}
            step={15}
            value={flexibility}
            onValueChange={setFlexibility}
            minimumTrackTintColor="#4A90E2"
            maximumTrackTintColor="#E0E0E0"
            thumbTintColor="#4A90E2"
          />
          <View style={styles.sliderLabels}>
            <Text style={styles.sliderLabel}>0h</Text>
            <Text style={styles.sliderLabel}>8h</Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={handleSave}
        >
          <Text style={styles.addButtonText}>Add Medication</Text>
        </TouchableOpacity>
      </View>

      {showTimePicker && (
        <View style={styles.modalOverlay}>
          <View style={styles.pickerModal}>
            <View style={styles.pickerHeader}>
              <TouchableOpacity onPress={() => setShowTimePicker(false)}>
                <Text style={styles.pickerButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.pickerTitle}>Select Time</Text>
              <TouchableOpacity onPress={handleTimeConfirm}>
                <Text style={styles.pickerButton}>Done</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.pickerContent}>
              <Picker
                selectedValue={selectedHour}
                style={styles.wheelPicker}
                onValueChange={(value) => setSelectedHour(value)}
              >
                {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hour) => (
                  <Picker.Item
  key={hour}
  label={hour.toString().padStart(2, '0')}
  value={hour}
  color="black"
/>
                ))}
              </Picker>
              <Picker
                selectedValue={selectedMinute}
                style={styles.wheelPicker}
                onValueChange={(value) => setSelectedMinute(value)}
              >
                {Array.from({length: 60}, (_, i) => i).map((minute) => (
                  <Picker.Item
  key={minute}
  label={minute.toString().padStart(2, '0')}
  value={minute}
  color="black"
/>
                ))}
              </Picker>
              <Picker
                selectedValue={selectedPeriod}
                style={styles.wheelPicker}
                onValueChange={(value) => setSelectedPeriod(value)}
              >
                <Picker.Item label="AM" value="AM" color="black" />
<Picker.Item label="PM" value="PM" color="black" />
              </Picker>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    marginRight: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
  },
  timeSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeButton: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  timeText: {
    fontSize: 16,
    color: '#333',
  },
  removeButton: {
    marginLeft: 8,
  },
  addTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  pickerModal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    paddingBottom: Platform.OS === 'ios' ? 20 : 0,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A90E2',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  prescriptionPreview: {
    marginBottom: 20,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  prescriptionImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 4,
    alignItems: 'center',
    
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  pickerButton: {
    color: '#4A90E2',
    fontSize: 16,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  pickerContent: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  wheelPicker: {
    width: Platform.OS === 'ios' ? 100 : 80,
    height: 215,
  },
  scanButtonDisabled: {
    opacity: 0.7,
  },
  slider: {
    width: '100%',
    height: 40,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  sliderLabel: {
    fontSize: 14,
    color: '#666',
  },
  addTimeText: {
    marginLeft: 8,
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '600',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  addButton: {
    backgroundColor: '#4A90E2',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  
  cameraModal: {
    flex: 1,
    backgroundColor: 'black',
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFillObject,
    padding: 20,
  },
  cameraHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Platform.OS === 'ios' ? 40 : 20,
  },
  cameraBack: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  cameraControls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
