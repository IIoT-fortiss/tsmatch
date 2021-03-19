import React from "react";
import Icon from "react-native-vector-icons/Entypo";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import store from "../config/store";
import * as Colors from '../constant/string/Colors';

export default class DeviceService {
    /**
     * Create an icon for specific sensors/devices
     * @param name
     * @returns {JSX.Element}
     */
    static getDeviceIconByType(name) {
        if (name.toLowerCase().includes("temperature")) {
            return <Icon color={Colors.blue} name="thermometer" size={50}/>;
        } else if (name.toLowerCase().includes("humidity")) {
            return <Icon color={Colors.blue} name="water" size={50}/>;
        } else if (name.toLowerCase().includes("sound")) {
            return <Icon color={Colors.blue} name="sound" size={50}/>;
        } else if (name.toLowerCase().includes("co2")) {
            return <Icon color={Colors.blue} name="air" size={50}/>;
        } else if (name.toLowerCase().includes("particulate")) {
            return <MaterialCommunityIcons color={Colors.blue} name="air-filter" size={50}/>
        } else {
            return <Icon name="help" size={50}/>;
        }
    }

    static getLocationTextFromDeviceDefinition(device) {
        let locationString = "";
        Object.keys(device.location).map((key) => {
            locationString += key + ": " + device.location[key] + " ";
        })

        return locationString;
    }

    static storeDevice(payload) {
        // check if the advertised device exists in react redux
        for (let i = 0; i < store.getState().device.deviceList.length; i++) {
            if (store.getState().device.deviceList[i].objectId === payload.sensor.objectId) {
                return;
            }
        }

        console.log("New sensor discovered: ", payload.sensor.name, " - ", payload.sensor.objectId);
        // store device in react redux
        const device = {
            name: payload.sensor.name,
            thing: payload.sensor.thing.name,
            location: payload.location.metadata,
            unit: payload.sensor.unitOfMeasurement.name,
            description: payload.sensor.description,
            objectId: payload.sensor.objectId,
            parentObjectId: payload.sensor.thing.objectId
        };

        store.dispatch({type: "ADD_DEVICE", device: device});
    }
}
