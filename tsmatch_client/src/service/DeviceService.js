/**
 * Copyright (C) 2021-2025 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @editor Ricardo da Costa Lima – "dacostalima@fortiss.org"
 * @version 4.0
 * Includes device/sensor related common operations
 */

import React from "react";
import Entypo from "react-native-vector-icons/Entypo";
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import store from "../config/store";
import COLORS from '../theme/colors';

export default class DeviceService {
    /**
     * Create an icon for specific sensors/devices
     * @param name
     * @returns {JSX.Element}
     */
    static getDeviceIconByType(name) {
        if (name.toLowerCase().includes("temperature")) {
            return <Entypo color={COLORS.blue} name="thermometer" size={50} />;
        } else if (name.toLowerCase().includes("humidity")) {
            return <Entypo color={COLORS.blue} name="water" size={50} />;
        } else if (name.toLowerCase().includes("sound")) {
            return <Entypo color={COLORS.blue} name="sound" size={50} />;
        } else if (name.toLowerCase().includes("co2")) {
            return <Entypo color={COLORS.blue} name="air" size={50} />;
        } else if (name.toLowerCase().includes("particulate")) {
            return <MaterialCommunityIcons color={COLORS.blue} name="air-filter" size={50} />;
        } else if (name.toLowerCase().includes("occupancy")) {
            return <Ionicons color={COLORS.blue} name="people" size={50} />;
        } else {
            return <Entypo name="help" size={50} />;
        }
    }

    /**
     * Extract location string from a device object and format it
     * @param device
     * @returns {string}
     */
    static getLocationTextFromDeviceDefinition(device) {
        let locationString = "";
        locationString += "Building: " + device.location.building.name + ": " + device.location.building.address;
        locationString += " Floor: " + device.location.floor;
        locationString += " Room: " + device.location.room;
        return locationString;
    }

    /**
     * Store a given device into redux storage.
     * Uses payload.sensor.source if defined; otherwise, uses payload.sensor.thing_objectId as fallback.
     * Verifica duplicatas com base em objectId e source.
     * @param payload
     */
    static storeDevice(payload) {
        if (!payload || !payload.sensor) {
            console.warn('[DeviceService] unexpected discovery payload shape:', JSON.stringify(payload)?.slice(0, 300));
            return;
        }
        // Define o campo source a partir do payload: se sensor.source existir, use-o, senão use sensor.thing_objectId
        const source = payload.sensor.source ? payload.sensor.source : payload.sensor.thing_objectId;

        const currentDevices = store.getState().device.deviceList;
        const exists = currentDevices.find(device =>
            device.objectId === payload.sensor.objectId &&
            device.source === source
        );
        if (exists) {
            if (payload.sensor.description && exists.description !== payload.sensor.description) {
                store.dispatch({ type: "UPDATE_DEVICE", objectId: payload.sensor.objectId, source, description: payload.sensor.description });
            }
            return;
        }

        console.log("New sensor discovered:", payload.sensor.name, "-", payload.sensor.objectId, "-", source);

        const device = {
            name: payload.sensor.name,
            thing: payload.sensor.thing_name,
            location: payload.location,
            unit: payload.sensor.unitOfMeasurement_name,
            description: payload.sensor.description,
            objectId: payload.sensor.objectId,
            source: source
        };

        store.dispatch({ type: "ADD_DEVICE", device: device });
    }
}
