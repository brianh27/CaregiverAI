import React from 'react';
import {
  View,
  Text,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Modal,
  Image,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  takeMedicationPhoto,
    submitVerification,
  closeVerificationModal,
} from './verificationUtils';

import { MedicationTimelineItem } from './HomeScreen';

type VerificationStep = 'camera' | 'questions' | 'loading' | 'tips';

interface VerificationModalProps {
  visible: boolean;
  onClose: () => void;
  selectedMedication: MedicationTimelineItem | null;
  verificationStep: VerificationStep;
  setVerificationStep: React.Dispatch<React.SetStateAction<VerificationStep>>;
  capturedPhoto: string | null;
  setCapturedPhoto: React.Dispatch<React.SetStateAction<string | null>>;
  verificationAnswers: { [key: string]: boolean };
  setVerificationAnswers: React.Dispatch<React.SetStateAction<{ [key: string]: boolean }>>;
  aiAnalysisResult: any;
  setAiAnalysisResult: React.Dispatch<React.SetStateAction<any>>;
  loadDashboardData: () => Promise<void>;
}

export function VerificationModal({
  visible,
  onClose,
  selectedMedication,
  verificationStep,
  setVerificationStep,
  capturedPhoto,
  setCapturedPhoto,
  verificationAnswers,
  setVerificationAnswers,
  loadDashboardData,
}: VerificationModalProps) {
  if (!selectedMedication) return null;
    console.log(verificationStep)
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet">
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color="#333" />
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Take Medication</Text>
          <View style={{ width: 24 }} />
        </View>

        {verificationStep === 'camera' && (
          <View style={styles.cameraStep}>
            <Text style={styles.stepTitle}>Scan Your Medication</Text>
            <Text style={styles.stepSubtitle}>Take a photo of the pills you're about to take</Text>
            <View style={styles.medicationInfo}>
              <Text style={styles.medicationInfoText}>
                {selectedMedication.medication.name} - {selectedMedication.medication.dosage}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.cameraButton}
              onPress={() => takeMedicationPhoto(setCapturedPhoto, setVerificationStep)}
            >
              <Ionicons name="camera" size={48} color="#fff" />
              <Text style={styles.cameraButtonText}>Take Photo</Text>
            </TouchableOpacity>
          </View>
        )}

        {verificationStep === 'questions' && (
          <ScrollView style={styles.questionsStep}>
            <Text style={styles.stepTitle}>Verification Questions</Text>
            {capturedPhoto && (
              <Image
                source={{ uri: `data:image/jpeg;base64,${capturedPhoto}` }}
                style={styles.capturedPhotoPreview}
              />
            )}
            <View style={{ backgroundColor: '#FFEBEE', borderRadius: 8, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#F44336' }}>
                <Text style={{ color: '#F44336', fontWeight: 'bold', marginBottom: 8 }}>
                    Our image recognition has captured the following data:
                </Text>
                <Text style={{ color: '#D32F2F', fontSize: 16 }}>Medicine: Dementia pills</Text>
                <Text style={{ color: '#D32F2F', fontSize: 16 }}>Dosage: 2</Text>
            </View>
            <View style={styles.questionsList}>
              {(() => {
                const med = selectedMedication.medication;
                const symptoms ="dizziness, nausea, headache"; // Example symptoms
                const questions = [
                  `Did you take the correct medicine? ${med.name}?`,
                  `Did you take the correct dosage? (${med.dosage})?`,
                  med.directions ? `Did you follow these directions: "${med.directions}"?` : null,
                  `Our database of medications indicates that you may experience side effects ${symptoms} when taking this medication. Are you feeling well to take this medication?`,
                ].filter(Boolean) as string[];
                return questions.map((question, index) => (
                  <View key={index} style={styles.questionItem}>
                    <Text style={styles.questionText}>{question}</Text>
                    <View style={styles.questionButtons}>
                      <TouchableOpacity
                        style={[styles.questionButton, verificationAnswers[question] === true && styles.questionButtonSelected]}
                        onPress={() => setVerificationAnswers((prev: { [key: string]: boolean }) => ({ ...prev, [question]: true }))}
                      >
                        <Text style={[styles.questionButtonText, verificationAnswers[question] === true && styles.questionButtonTextSelected]}>
                          Yes
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.questionButton, verificationAnswers[question] === false && styles.questionButtonSelected]}
                        onPress={() => setVerificationAnswers((prev: { [key: string]: boolean }) => ({ ...prev, [question]: false }))}
                      >
                        <Text style={[styles.questionButtonText, verificationAnswers[question] === false && styles.questionButtonTextSelected]}>
                          No
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ));
              })()}
            </View>
            <TouchableOpacity
              style={styles.analyzeButton}
              onPress={() => submitVerification(selectedMedication, setVerificationStep, loadDashboardData)}
            >
              <Text style={styles.analyzeButtonText}>Analyze & Continue</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

    

        {verificationStep === 'loading' && (
          <View style={styles.loadingStep}>
            <ActivityIndicator size="large" color="#4A90E2" />
            <Text style={styles.loadingText}>Sending information to caregiver...</Text>
          </View>
        )}

        {verificationStep === 'tips' && (
          <ScrollView style={styles.tipsStep}>
            <Text style={styles.stepTitle}>Post-Medication Tips</Text>
            <View style={styles.tipCard}>
              <Ionicons name="checkmark-circle" size={24} color="#4CAF50" />
              <Text style={styles.tipTitle}>Medication Taken Successfully!</Text>
            </View>
            <View style={styles.tipsContainer}>
              <Text style={styles.tipsTitle}>Important Reminders:</Text>
              <Text style={styles.tipText}>• Avoid alcohol while taking this medication</Text>
              <Text style={styles.tipText}>• Do not drive if you feel drowsy</Text>
              <Text style={styles.tipText}>• Take with food if stomach upset occurs</Text>
              <Text style={styles.tipText}>• Stay hydrated throughout the day</Text>
            </View>
            <View style={styles.symptomsReminder}>
              <Ionicons name="warning-outline" size={20} color="#FF8F00" />
              <Text style={styles.symptomsText}>
                If you experience any unknown symptoms, please mark them down in your health journal. 
                If symptoms persist, contact your doctor immediately.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.finishButton}
              onPress={onClose}
            >
              <Text style={styles.finishButtonText}>Done</Text>
            </TouchableOpacity>
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4A90E2',
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  streakText: {
    marginLeft: 6,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FF6B35',
  },
  calendarContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 16,
  },
  calendarWeek: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  calendarDay: {
    alignItems: 'center',
    padding: 8,
  },
  dayText: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 8,
  },
  todayText: {
    color: '#4A90E2',
    fontWeight: 'bold',
  },
  dayDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  viewAllText: {
    fontSize: 16,
    color: '#4A90E2',
    marginRight: 4,
  },
  missedBanner: {
    backgroundColor: '#FFEBEE',
    borderLeftWidth: 4,
    borderLeftColor: '#F44336',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  missedBannerText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#D32F2F',
    marginBottom: 12,
    textAlign: 'center',
  },
  missedBannerButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  missedButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
  },
  yesButton: {
    backgroundColor: '#4CAF50',
  },
  noButton: {
    backgroundColor: '#F44336',
  },
  yesButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  noButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  pillsOverview: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  pillsLeft: {
    flex: 1,
    alignItems: 'center',
  },
  pillsNumber: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333333',
  },
  pillsLabel: {
    fontSize: 14,
    color: '#666666',
    marginTop: 4,
  },
  pillsChart: {
    flex: 1,
    justifyContent: 'center',
  },
  chartContainer: {
    height: 40,
    backgroundColor: '#E0E0E0',
    borderRadius: 20,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  chartFill: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    backgroundColor: '#4A90E2',
    borderRadius: 16,
  },
  chartText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: 'bold',
    color: '#333333',
  },
  timelineSection: {
    marginBottom: 24,
  },
  timelineSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  debugButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  timelineSubtitle: {
    fontSize: 14,
    color: '#666666',
    marginTop: 4,
  },
  addSampleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4A90E2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 4,
  },
  addSampleButtonText: {
    fontSize: 12,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  debugNotificationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF6B35',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 4,
  },
  debugButtonText: {
    fontSize: 10,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  emptyTimeline: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
  },
  emptyTimelineText: {
    fontSize: 16,
    color: '#666666',
    marginTop: 12,
    fontWeight: '500',
  },
  emptyTimelineSubtext: {
    fontSize: 14,
    color: '#999999',
    marginTop: 4,
  },
  timelineContainer: {
    paddingVertical: 8,
  },
  medicationTimelineItem: {
    width: 150,
    height: 120,
    borderRadius: 12,
    padding: 12,
    marginRight: 12,
    justifyContent: 'space-between',
    position: 'relative',
  },
  timelineItemHeader: {
    flexDirection: 'column',
  },
  medicationName: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  medicationTime: {
    fontSize: 12,
    fontWeight: '600',
  },
  medicationDosage: {
    fontSize: 12,
  },
  medicationDate: {
    fontSize: 10,
    opacity: 0.8,
  },
  refillIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  currentIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
  },
  healthTip: {
    flexDirection: 'row',
    backgroundColor: '#FFF8E1',
    borderRadius: 8,
    padding: 16,
    alignItems: 'flex-start',
  },
  healthTipText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: '#FF8F00',
    lineHeight: 20,
  },
  
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
  },
  cameraStep: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 8,
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 16,
    color: '#666666',
    marginBottom: 32,
    textAlign: 'center',
  },
  medicationInfo: {
    backgroundColor: '#F0F8FF',
    padding: 16,
    borderRadius: 8,
    marginBottom: 32,
  },
  medicationInfoText: {
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '600',
    textAlign: 'center',
  },
  cameraButton: {
    backgroundColor: '#4A90E2',
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 8,
  },
  questionsStep: {
    flex: 1,
    padding: 20,
  },
  capturedPhotoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 24,
  },
  questionsList: {
    marginBottom: 24,
  },
  questionItem: {
    marginBottom: 20,
  },
  questionText: {
    fontSize: 16,
    color: '#333333',
    marginBottom: 12,
  },
  questionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  questionButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    alignItems: 'center',
  },
  questionButtonSelected: {
    borderColor: '#4A90E2',
    backgroundColor: '#F0F8FF',
  },
  questionButtonText: {
    fontSize: 14,
    color: '#666666',
  },
  questionButtonTextSelected: {
    color: '#4A90E2',
    fontWeight: 'bold',
  },
  analyzeButton: {
    backgroundColor: '#4A90E2',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  analyzeButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  previewStep: {
    flex: 1,
    padding: 20,
  },
  analysisResult: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  analysisTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 12,
  },
  analysisText: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 4,
  },
  mismatchAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  mismatchText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#F44336',
  },
  submitButton: {
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingStep: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipsStep: {
    flex: 1,
    padding: 20,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E8',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  tipTitle: {
    marginLeft: 12,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  tipsContainer: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333333',
    marginBottom: 12,
  },
  tipText: {
    fontSize: 14,
    color: '#666666',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: Platform.OS === 'ios' ? 40 : 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4A90E2',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    zIndex: 999,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  actionMenu: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 16,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  actionText: {
    fontSize: 16,
    marginLeft: 12,
    color: '#333',
    marginBottom: 6,
    lineHeight: 20,
  },
  symptomsReminder: {
    flexDirection: 'row',
    backgroundColor: '#FFF8E1',
    padding: 16,
    borderRadius: 8,
    marginBottom: 24,
  },
  symptomsText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 14,
    color: '#FF8F00',
    lineHeight: 20,
  },
  finishButton: {
    backgroundColor: '#4A90E2',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  finishButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  }
});