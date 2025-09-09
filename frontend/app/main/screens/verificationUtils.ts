import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { storageService, MedicationLog } from '../../services/storage';
import { MedicationTimelineItem } from './HomeScreen';

export async function takeMedicationPhoto(
  setCapturedPhoto: React.Dispatch<React.SetStateAction<string | null>>,
  setVerificationStep: React.Dispatch<React.SetStateAction<'camera' | 'questions' | 'loading' | 'tips'>>
) {
  try {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Camera permission is required to verify medication intake.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
      base64: true,
    });
    if (!result.canceled && result.assets[0].base64) {
      setCapturedPhoto(result.assets[0].base64);
      setVerificationStep('questions');
    }
  } catch (error) {
    console.error('Error taking photo:', error);
    Alert.alert('Error', 'Failed to take photo. Please try again.');
  }
}


export async function submitVerification(
  selectedMedication: MedicationTimelineItem | null,
  setVerificationStep: React.Dispatch<React.SetStateAction<'camera' | 'questions' | 'loading' | 'tips'>>,
  
  loadDashboardData: () => Promise<void>
) {
  
  if (!selectedMedication) return;
  setVerificationStep('loading');
  
  try {
    // Create or update medication log
    
    const log: MedicationLog = {
      id: selectedMedication.log_id || `log-${Date.now()}-${Math.random()}`,
      medication_id: selectedMedication.medication.id,
      scheduled_time: selectedMedication.scheduled_time.toISOString(),
      status: 'taken',
      taken_at: new Date().toISOString(),
    };
    
    console.log("submitting...", log);  
    await storageService.saveMedicationLog(log);
    
    // Update remaining pills
    console.log(await storageService.getMedicationLogs(),"med logs")
    // Refresh dashboard data
    await loadDashboardData();
    setVerificationStep('tips');
  } catch (error) {
    console.error('Error submitting verification:', error);
    Alert.alert('Error', 'Failed to submit verification.');
  }
}

export function closeVerificationModal(
  setShowVerificationModal: React.Dispatch<React.SetStateAction<boolean>>,
  setSelectedMedication: React.Dispatch<React.SetStateAction<MedicationTimelineItem | null>>,
  setCapturedPhoto: React.Dispatch<React.SetStateAction<string | null>>,
  setVerificationAnswers: React.Dispatch<React.SetStateAction<{ [key: string]: boolean }>>,
  setAiAnalysisResult: React.Dispatch<React.SetStateAction<any>>,
  setVerificationStep: React.Dispatch<React.SetStateAction<'camera' | 'questions' |'loading' | 'tips'>>,
  loadDashboardData: () => Promise<void>
) {
  setShowVerificationModal(false);
  setSelectedMedication(null);
  setCapturedPhoto(null);
  setVerificationAnswers({});
  setAiAnalysisResult(null);
  setVerificationStep('camera');
  loadDashboardData();
}
