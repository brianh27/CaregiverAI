import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import HomeScreen from './screens/HomeScreen';
import HealthJournalScreen from './screens/HealthJournalScreen';
import SettingsScreen from './screens/SettingsScreen';
import AddMedicationScreen from './screens/AddMedicationScreen';
import MyMedicationsScreen from './screens/MyMedicationsScreen';
import VerifyScreen from './screens/VerifyScreen';
const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

interface MainAppProps {
  userId: string;
  onResetOnboarding: () => void;
}

type RootStackParamList = {
  MainTabs: undefined;
  AddMedication: undefined;
  verify: undefined;
};

type TabParamList = {
  HomeTab: undefined;
  'Health Journal': undefined;
  'My Medications': undefined;
  Settings: undefined;
};

type TabRouteProp = RouteProp<TabParamList, keyof TabParamList>;
export type RootStackNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const TabNavigator: React.FC<MainAppProps> = ({ userId, onResetOnboarding }) => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }: { focused: boolean; color: string; size: number }) => {
        let iconName: keyof typeof Ionicons.glyphMap;

        if (route.name === 'HomeTab') {
          iconName = focused ? 'home' : 'home-outline';
        } else if (route.name === 'Health Journal') {
          iconName = focused ? 'journal' : 'journal-outline';
        } else if (route.name === 'My Medications') {
          iconName = focused ? 'medical' : 'medical-outline';
        } else if (route.name === 'Settings') {
          iconName = focused ? 'settings' : 'settings-outline';
        } else {
          iconName = 'home-outline';
        }

        return <Ionicons name={iconName} size={size} color={color} />;
      },
      tabBarActiveTintColor: '#4A90E2',
      tabBarInactiveTintColor: '#8E8E93',
      tabBarStyle: {
        backgroundColor: '#ffffff',
        borderTopColor: '#E0E0E0',
        borderTopWidth: 1,
        paddingBottom: 5,
        paddingTop: 5,
        height: 60,
      },
      headerShown: false,
    })}
  >
    <Tab.Screen 
      name="HomeTab" 
      options={{ title: 'Home' }}
    >
      {(props) => <HomeScreen {...props} userId={userId} />}
    </Tab.Screen>
    <Tab.Screen name="Health Journal">
      {(props) => <HealthJournalScreen {...props} userId={userId} />}
    </Tab.Screen>
    <Tab.Screen name="My Medications">
      {(props) => <MyMedicationsScreen {...props} userId={userId} />}
    </Tab.Screen>
    <Tab.Screen name="Settings">
      {(props) => <SettingsScreen {...props} userId={userId} onResetOnboarding={onResetOnboarding} />}
    </Tab.Screen>
  </Tab.Navigator>
);

export default function MainApp({ userId, onResetOnboarding }: MainAppProps) {
  return (
    <Stack.Navigator initialRouteName="MainTabs">
      <Stack.Screen 
        name="MainTabs" 
        options={{ headerShown: false }}
      >
        {() => <TabNavigator userId={userId} onResetOnboarding={onResetOnboarding} />}
      </Stack.Screen>
      <Stack.Screen 
        name="AddMedication"
        options={{
          title: 'Add Medication',
          headerStyle: {
            backgroundColor: '#4A90E2'
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: 'bold'
          }
        }}
      >
        {(props) => <AddMedicationScreen {...props} userId={userId} />}
      </Stack.Screen>
      <Stack.Screen
        name="verify"
        component={VerifyScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
