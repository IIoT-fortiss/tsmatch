/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – bnouhanna@fortiss.org
 * @version 1.0
 * specify the controller for the IoT Thing coaty agent based on the sensorSource controller
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {AdvertiseEvent, CoatyObject, ResolveEvent, TimeInterval, Uuid} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {
    EncodingTypes,
    FeatureOfInterest,
    MockSensorIo,
    Observation,
    Sensor,
    SensorContainer,
    SensorSourceController,
    SensorThingsTypes,
    Thing,
} from "@coaty/core/sensor-things";
import * as dhtSensorDriver from "node-dht-sensor";
import * as sensor_config from "../sensor";
import { v4 as uuidv4 } from "uuid";

/**
 * Handles registration of sensor objects.
 */
export class SensorThingsController extends SensorSourceController {

    private _thing: Thing;
    private _sensorsArray: Sensor[] = [];
    private _featureOfInterest: FeatureOfInterest;
    private _airQualitySensor: sensor_config.AirQualitySensor;
    private _soundSensor: sensor_config.SoundSensor;

    private _dataStore = new Map<Uuid, CoatyObject>();

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        this._airQualitySensor = new sensor_config.AirQualitySensor();
        this._soundSensor = new sensor_config.SoundSensor();

        this._createObjects();
        this._observeDiscover();

        NodeUtils.logInfo(`${this._thing.name} ID: ${this._thing.objectId}`);
    }

    protected createObservation(
        container: SensorContainer,
        value: any,
        resultQuality?: string[],
        validTime?: TimeInterval,
        parameters?: { [key: string]: any; }): Observation {
        return super.createObservation(
            container,
            this._observation(container.sensor.objectId),
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId);
    }

    private _createObjects() {
        this._sensorsArray = [];
        this._thing = {
            name: "Environment monitoring Thing",
            objectId: uuidv4(),
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            parentObjectId: this.container.identity.objectId,
            coreType: "CoatyObject",
            description: "A device that can measure the air quality",
            locationId: this._featureOfInterest.objectId,
        };
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        this._registerSensor(sensor_config.humiditySensorConfig(this._thing.objectId));
        this._registerSensor(sensor_config.temperatureSensorConfig(this._thing.objectId));
        this._registerSensor(this._airQualitySensor._getSensorConfig(this._thing.objectId));
        this._registerSensor(this._soundSensor._getSensorConfig(this._thing.objectId));

        this._featureOfInterest = {
            name: "Location",
            objectId: uuidv4(),
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
                building: "HT",
                floor: "15",
                room: "1",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
    }

    private _registerSensor(sensor: Sensor) {
        this._dataStore.set(sensor.objectId, sensor);
        this._sensorsArray.push(sensor);
        this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
    }

    private _observeDiscover() {
        this.communicationManager.observeDiscover()
            .subscribe(event => {
                if (event.data.isDiscoveringObjectId) {
                    if (this._dataStore.has(event.data.objectId)) {
                        event.resolve(ResolveEvent.withObject(this._dataStore.get(event.data.objectId)));
                    }
                } else if (event.data.isObjectTypeCompatible(SensorThingsTypes.OBJECT_TYPE_THING)) {
                    event.resolve(ResolveEvent.withObject(this._thing));
                } else if (event.data.isObjectTypeCompatible(SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST)) {
                    event.resolve(ResolveEvent.withObject(this._featureOfInterest));
                }
            });
    }

    private _observation(sensorId: string): number {
        const metricIndex = this._sensorsArray.findIndex(s => s.objectId === sensorId);
        switch (metricIndex) {
            case 0:
                console.log("Humidity: ", dhtSensorDriver.read(22, 4).humidity);
                return dhtSensorDriver.read(22, 4).humidity;
            case 1:
                console.log("Temperature: ", dhtSensorDriver.read(22, 4).temperature);
                return dhtSensorDriver.read(22, 4).temperature;
            case 2:
                console.log("Air Quality: ", this._airQualitySensor._value);
                return this._airQualitySensor._value;
            case 3:
                console.log("Sound: ", this._soundSensor._value);
                return this._soundSensor._value;
            default:
                throw new TypeError("There are only three metrics. Got index " + metricIndex);
        }
    }
}
