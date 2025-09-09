import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Dimensions,
  Platform,
  FlatList,
  Modal,
  Image,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { takeMedicationPhoto,  submitVerification, closeVerificationModal } from './verificationUtils';

const { width } = Dimensions.get('window');
import { storageService, type Medication, type MedicationLog } from '../../services/storage';

interface HomeScreenProps {
  userId: string;
  navigation: any;
}



export interface MedicationTimelineItem {
  id: string;
  medication: Medication;
  scheduled_time: Date;
  status: 'upcoming' | 'current' | 'taken' | 'missed';
  log_id?: string;
}

interface DashboardData {
  user_profile: any;
  medications: Medication[];
  allLogs: MedicationLog[];
  streak: number;
  total_pills_taken: number;
  today_date: string;
}

export default function HomeScreen({ userId, navigation }: HomeScreenProps) {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [missedMedications, setMissedMedications] = useState(0);
  const [medicationTimeline, setMedicationTimeline] = useState<MedicationTimelineItem[]>([]);
  
  
  const timelineRef = useRef<FlatList>(null);
  // Track last visible index for Return button
  const [lastVisibleIndex, setLastVisibleIndex] = useState<number | null>(null);

  // Helper to find the first non-missed index
  const getFirstVisibleIndex = () => {
    return medicationTimeline.findIndex(item => item.status !== 'missed');
  };

  // Helper to scroll to last visible or first non-missed
  const scrollToPresent = () => {
    let targetIndex = lastVisibleIndex;
    if (targetIndex == null || targetIndex < 0 || targetIndex >= medicationTimeline.length) {
      targetIndex = getFirstVisibleIndex();
    }
    if (targetIndex !== -1 && timelineRef.current) {
      timelineRef.current.scrollToIndex({
        index: targetIndex,
        animated: true,
        viewPosition: 0.3, // center-ish
      });
    }
  };

  // FlatList viewability config and handler
  const viewabilityConfig = { itemVisiblePercentThreshold: 50 };
  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems && viewableItems.length > 0) {
      setLastVisibleIndex(viewableItems[0].index);
    }
  });

  const calculateCompletionPercentage = (): number => {
    if (!dashboardData || !medicationTimeline) return 0;
    
    // Get total medications scheduled for today
    const today = new Date().toDateString();
    const todayMedications = medicationTimeline.filter(item => 
      item.scheduled_time.toDateString() === today
    );
    
    if (todayMedications.length === 0) return 0;
    
    // Count taken medications
    const takenMedications = todayMedications.filter(item => 
      item.status === 'taken'
    ).length;
    
    // Calculate percentage
    const percentage = Math.round((takenMedications / todayMedications.length) * 100);
    return Math.min(100, Math.max(0, percentage)); // Ensure between 0 and 100
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [])
  );
  console.log(dashboardData);
  const loadDashboardData = async () => {
    try {
      const data = await storageService.getDashboardData(userId);
      
      setDashboardData(data);
      // Generate medication timeline and missed count
      const { timeline, missedCount } = generateMedicationTimeline(data.medications, data.allLogs);
      setMedicationTimeline(timeline);
      setMissedMedications(missedCount);
    } catch (error) {
      console.error('Error loading dashboard:', error);
      Alert.alert('Error', 'Failed to load data. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Generate timeline and missed count by comparing schedule to logs
  const generateMedicationTimeline = (medications: Medication[], logs: MedicationLog[]) => {
    const timeline: MedicationTimelineItem[] = [];
    const now = new Date();
    const today = now.toDateString();
    let missedCount = 0;
    let uniqueIndex = 0; // Add unique index to prevent duplicate keys

    // Helper: is this scheduled time in the past?
    const isPast = (date: Date) => date.getTime() < now.getTime();

    // Generate timeline for the past 7 days and next 7 days
    for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
      const currentDate = new Date();
      currentDate.setDate(now.getDate() + dayOffset);

      medications.forEach(medication => {
        medication.time_slots.forEach(timeSlot => {
          const [hours, minutes] = timeSlot.split(':').map(Number);
          const scheduledTime = new Date(currentDate);
          scheduledTime.setHours(hours, minutes, 0, 0);

          // Only add medications that are scheduled for current time or later
          if (scheduledTime.getTime() >= now.getTime()) {
            // Find corresponding log
            const log = logs.find(l =>
              l.medication_id === medication.id &&
              new Date(l.scheduled_time).getTime() === scheduledTime.getTime()
            );

          let status: MedicationTimelineItem['status'] = 'upcoming';
          if (log && log.status === 'taken') {
            status = 'taken'; // Blue
          } else if (!log && isPast(scheduledTime)) {
            status = 'missed'; // Red
            missedCount++;
          } else if (log && log.status === 'missed') {
            status = 'missed'; // Red (explicitly missed)
            missedCount++;
          } else if (!log) {
            // Check if medication is currently takeable (within flexibility window)
            const timeDiff = Math.abs(scheduledTime.getTime() - now.getTime()) / (1000 * 60);
            const flexibilityWindow = medication.flexibility_window || 60; // Use medication's flexibility or default 60 min
            if (timeDiff <= flexibilityWindow) {
              status = 'current'; // Green - within taking window
            } else {
              status = 'upcoming'; // Gray - not yet time to take
            }
          }

          timeline.push({
            id: `${medication.id}-${scheduledTime.getTime()}-${uniqueIndex++}`,
            medication,
            scheduled_time: scheduledTime,
            status,
            log_id: log?.id
          });
          } // Close the if statement for scheduledTime >= now
        });
      });
    }

    // Sort by scheduled time
    timeline.sort((a, b) => a.scheduled_time.getTime() - b.scheduled_time.getTime());

    // Auto-scroll to first non-missed (white) box
    setTimeout(() => {
      scrollToPresent();
    }, 500);

    return { timeline, missedCount };
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const handleMedicationPress = (item: MedicationTimelineItem) => {
    // Only allow interaction with current pills or already taken pills
    if (item.status === 'current' || item.status === 'taken') {
      navigation.navigate('verify', { medication: item });
    } else {
      Alert.alert(
        'Cannot Take Medication',
        'This medication cannot be taken right now. Please wait until the scheduled time.',
        [{ text: 'OK' }]
      );
    }
  };

  // Use imported takeMedicationPhoto

  // Use imported verifyPhoto

  // Use imported submitVerification




  // Use imported closeVerificationModal

  // Slightly adjust color based on medication id for visual distinction

  

  const getStatusColor = (status: MedicationTimelineItem['status'], medId?: string) => {
    let base = '#F5F5F5';
    switch (status) {
      case 'current': base = '#4CAF50'; break; // Green for current/clickable pills
      case 'taken': base = '#2196F3'; break;   // Blue for taken pills
      case 'missed': base = '#F44336'; break; // Red for missed pills
      default: base = '#F5F5F5';              // Gray for upcoming pills
    }
    return base;
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit', 
      hour12: true 
    });
  };

  const formatDate = (date: Date) => {
    const today = new Date().toDateString();
    const tomorrow = new Date(Date.now() + 86400000).toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (date.toDateString() === today) return 'Today';
    if (date.toDateString() === tomorrow) return 'Tomorrow';
    if (date.toDateString() === yesterday) return 'Yesterday';
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const renderMedicationItem = ({ item }: { item: MedicationTimelineItem }) => {
    const statusColor = getStatusColor(item.status, item.medication.id);
    const isClickable = item.status === 'current' || item.status === 'taken';
    
    return (
      <TouchableOpacity
        style={[
          styles.medicationTimelineItem, 
          { 
            backgroundColor: statusColor,
            opacity: isClickable ? 1 : 0.7 // Slightly dim non-clickable items
          }
        ]}
        onPress={() => handleMedicationPress(item)}
        disabled={false}
      >
        <View style={styles.timelineItemHeader}>
          <Text style={[styles.medicationName, { color: item.status === 'upcoming' ? '#333' : '#fff' }]}>
            {item.medication.name}
          </Text>
          <Text style={[styles.medicationTime, { color: item.status === 'upcoming' ? '#666' : '#fff' }]}>
            {formatTime(item.scheduled_time)}
          </Text>
        </View>
        
        <Text style={[styles.medicationDosage, { color: item.status === 'upcoming' ? '#666' : '#fff' }]}>
          {item.medication.dosage}
        </Text>
        
        <Text style={[styles.medicationDate, { color: item.status === 'upcoming' ? '#999' : '#fff' }]}>
          {formatDate(item.scheduled_time)}
        </Text>
        
        {item.medication.refill_info && (
          <View style={styles.refillIndicator}>
            <Ionicons name="refresh" size={12} color={item.status === 'upcoming' ? '#4A90E2' : '#fff'} />
          </View>
        )}
        
        {item.status === 'current' && (
          <View style={styles.currentIndicator}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  

  const getDayStatus = (date: Date) => {
    if (!medicationTimeline) return 'none';
    
    const dayMedications = medicationTimeline.filter(item => 
      item.scheduled_time.toDateString() === date.toDateString()
    );
    
    if (dayMedications.length === 0) return 'none';
    
    const allTaken = dayMedications.every(item => item.status === 'taken');
    const anyMissed = dayMedications.some(item => item.status === 'missed');
    const hasCurrent = dayMedications.some(item => item.status === 'current');
    
    if (allTaken) return 'completed';
    if (anyMissed) return 'missed';
    if (hasCurrent) return 'current';
    return 'upcoming';
  };

  const getCalendarDayColor = (status: string) => {
    switch (status) {
      case 'completed': return '#4CAF50';  // Green
      case 'current': return '#4A90E2';    // Blue
      case 'missed': return '#F44336';     // Red
      case 'upcoming': return '#FFA726';   // Orange
      default: return '#E0E0E0';           // Grey
    }
  };

  const renderCalendarWeek = () => {
    const days = [];
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const isToday = i === 0;
      const status = getDayStatus(date);
      
      days.push(
        <TouchableOpacity 
          key={i} 
          style={styles.calendarDay}
          onPress={() => {
            const currentIndex = medicationTimeline.findIndex(item => 
              item.scheduled_time.toDateString() === date.toDateString()
            );
            if (currentIndex !== -1 && timelineRef.current) {
              timelineRef.current.scrollToIndex({
                index: Math.max(0, currentIndex),
                animated: true,
                viewPosition: 0.3
              });
            }
          }}
        >
          <Text style={[styles.dayText, isToday && styles.todayText]}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'][date.getDay()]}
          </Text>
          <View style={[styles.dayDot, { backgroundColor: getCalendarDayColor(status) }]} />
        </TouchableOpacity>
      );
    }
    
    return days;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>



        <View style={styles.loadingContainer}>
          <Ionicons name="medical" size={40} color="#4A90E2" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.appName}>Caregiver</Text>
          <View style={styles.streakContainer}>
            <Ionicons name="flame" size={20} color="#FF6B35" />
            <Text style={styles.streakText}>{dashboardData?.streak || 0}</Text>
          </View>
        </View>

        {/* Calendar Week View */}
        <View style={styles.calendarContainer}>
          <Text style={styles.sectionTitle}>This Week</Text>
          <View style={styles.calendarWeek}>
            {renderCalendarWeek()}
          </View>
          <TouchableOpacity style={styles.viewAllButton}>
            <Text style={styles.viewAllText}>View Full Calendar</Text>
            <Ionicons name="chevron-forward" size={16} color="#4A90E2" />
          </TouchableOpacity>
        </View>

        {/* Missed Medication Banner */}
        {missedMedications > 0 && (
          <View style={styles.missedBanner}>
            <Text style={styles.missedBannerText}>
              You have missed a pill. Your caregiver has been notified.
            </Text>
            <View style={styles.missedBannerButtons}>
                <TouchableOpacity
                style={[styles.missedButton, styles.yesButton]}
                onPress={() => setMissedMedications(0)}
                >
                <Text style={styles.yesButtonText}>Yes, I took it</Text>
                </TouchableOpacity>
                <TouchableOpacity
                style={[styles.missedButton, styles.noButton]}
                onPress={() => setMissedMedications(0)}
                >
                <Text style={styles.noButtonText}>No, I haven't</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Pills Overview */}
        <View style={styles.pillsOverview}>
          <View style={styles.pillsLeft}>
            <Text style={styles.pillsNumber}>{dashboardData?.total_pills_taken || 0}</Text>
            <Text style={styles.pillsLabel}>Pills Taken</Text>
          </View>
          <View style={styles.pillsChart}>
            <View style={styles.chartContainer}>
              <View style={[styles.chartFill, { width: `${calculateCompletionPercentage()}%` }]} />
              <Text style={styles.chartText}>{calculateCompletionPercentage()}% Complete</Text>
            </View>
          </View>
        </View>

        {/* Medication Timeline */}
        <View style={styles.timelineSection}>
          <View style={styles.timelineSectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Medication Schedule</Text>
              <Text style={styles.timelineSubtitle}>Scroll to see past and upcoming medications</Text>
            </View>
            <TouchableOpacity style={{marginLeft: 15, backgroundColor: '#4A90E2', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8}} onPress={scrollToPresent}>
              <Text style={{color: '#fff', fontWeight: 'bold'}}>Return</Text>
            </TouchableOpacity>
          </View>
          {medicationTimeline.length > 0 ? (
            <FlatList
              ref={timelineRef}
              data={medicationTimeline}
              renderItem={renderMedicationItem}
              keyExtractor={item => item.id}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.timelineContainer}
              getItemLayout={(data, index) => ({
                length: 160,
                offset: 160 * index,
                index,
              })}
              onViewableItemsChanged={onViewableItemsChanged.current}
              viewabilityConfig={viewabilityConfig}
            />
          ) : (
            <View style={styles.emptyTimeline}>
              <Ionicons name="medical-outline" size={48} color="#CCCCCC" />
              <Text style={styles.emptyTimelineText}>No medications scheduled</Text>
              <Text style={styles.emptyTimelineSubtext}>Add medications to see them here</Text>
            </View>
          )}
        </View>

      </ScrollView>
      
      
    </SafeAreaView>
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