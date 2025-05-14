/**
 * Copyright (C) 2025 fortiss GmbH
 * @author Ricardo da Costa Lima – "dacostalima@fortiss.org"
 * @version 1.0
 * 
 * Description:
 * ReactPackage implementation that registers the ForegroundServiceModule 
 * for use in a React Native application. This enables native Android services 
 * to be started and stopped from JavaScript.
 */

package com.tsmatchapp;


import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class ForegroundServicePackage implements ReactPackage {
    @Override
    public List<NativeModule> createNativeModules(ReactApplicationContext reactContext) {
        List<NativeModule> modules = new ArrayList<>();
        modules.add(new ForegroundServiceModule(reactContext));
        return modules;
    }

    @Override
    public List<ViewManager> createViewManagers(ReactApplicationContext reactContext) {
        return Collections.emptyList();
    }
}