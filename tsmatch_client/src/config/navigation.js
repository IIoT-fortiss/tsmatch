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

import Home from "../screens/HomeScreen";
import Describe from "../screens/DescribeScreen";
import Discover from "../screens/DiscoverScreen";
import Updates from "../screens/UpdatesScreen";
import AspectInsertResult from "../screens/AspectInsertResult";
import Settings from "../screens/SettingsScreen";

const Stack = createStackNavigator();

export default function Rootstack() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{ gestureEnabled: false, headerShown: false }}
      >
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="Describe" component={Describe} />
        <Stack.Screen name="Discover" component={Discover} />
        <Stack.Screen name="Updates" component={Updates} />
        <Stack.Screen name="AspectInsertResult" component={AspectInsertResult} />
        <Stack.Screen name="Settings" component={Settings} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
