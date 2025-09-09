import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { VerificationModal } from './VerificationModal';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { MedicationTimelineItem } from './HomeScreen';


export default function VerifyScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { medication } = route.params as { medication: MedicationTimelineItem };

  // Local state for modal logic
  const [verificationStep, setVerificationStep] = useState<'camera' | 'questions' | 'loading' | 'tips'>('camera');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [verificationAnswers, setVerificationAnswers] = useState<{ [key: string]: boolean }>({});
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);

  // Dummy loadDashboardData (replace with actual if needed)
  const loadDashboardData = async () => {};

  // Styles can be imported or defined here
  const styles = StyleSheet.create({
    container: { flex: 1 }
  });

  return (
    <View style={styles.container}>
      <VerificationModal
        visible={true}
        onClose={() => navigation.goBack()}
        selectedMedication={medication}
        verificationStep={verificationStep}
        setVerificationStep={setVerificationStep}
        capturedPhoto={capturedPhoto}
        setCapturedPhoto={setCapturedPhoto}
        verificationAnswers={verificationAnswers}
        setVerificationAnswers={setVerificationAnswers}
        aiAnalysisResult={aiAnalysisResult}
        setAiAnalysisResult={setAiAnalysisResult}
        loadDashboardData={loadDashboardData}
        
      />
    </View>
  );
}
