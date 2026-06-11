/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Defines the main stack navigation for the mobile app.
 */

import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";

// Import screen components
import Home from "../screens/HomeScreen";
import Describe from "../screens/DescribeScreen";
import Discover from "../screens/DiscoverScreen";
import Updates from "../screens/UpdatesScreen";
import AspectInsertResult from "../screens/AspectInsertResult";
import Settings from "../screens/SettingsScreen";
import DataManagementScreen from "../screens/DataManagementScreen";

/**
 * Create stack navigator instance
 * Handles navigation between different screens in the application
 */
const Stack = createStackNavigator();

/**
 * Root Stack Navigator
 * Configures the main navigation structure of the application
 * Defines screen hierarchy and navigation options
 * 
 * Screen Flow:
 * - Home: Main dashboard and entry point
 * - Describe: Service configuration interface
 * - Discover: Service discovery and browsing
 * - Updates: Real-time monitoring and updates
 * - AspectInsertResult: Feedback for service configurations
 * - Settings: Application configuration
 * - DataManagement: Data handling and storage management
 * 
 * @returns {JSX.Element} Configured navigation container
 */
export default function Rootstack() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          gestureEnabled: false, // Disable gesture-based navigation
          headerShown: false     // Hide default navigation header
        }}
      >
        {/* Main dashboard screen */}
        <Stack.Screen name="Home" component={Home} />
        
        {/* Service configuration screen */}
        <Stack.Screen name="Describe" component={Describe} />
        
        {/* Service discovery screen */}
        <Stack.Screen name="Discover" component={Discover} />
        
        {/* Monitoring and updates screen */}
        <Stack.Screen name="Updates" component={Updates} />
        
        {/* Configuration result feedback screen */}
        <Stack.Screen name="AspectInsertResult" component={AspectInsertResult} />
        
        {/* Application settings screen */}
        <Stack.Screen name="Settings" component={Settings} />
        
        {/* Data management screen */}
        <Stack.Screen name="DataManagement" component={DataManagementScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
