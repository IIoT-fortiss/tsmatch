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

const SYNTHETIC = process.env.SYNTHETIC === "true";

// Real driver (node-dht-sensor) or synthetic fallback, selected at startup.
const dhtSensorDriver: { read: (type: number, pin: number) => { humidity: number; temperature: number } } =
    SYNTHETIC
        ? { read: (_t, _p) => ({ humidity: 40 + Math.random() * 20, temperature: 20 + Math.random() * 6 }) }
        : require("node-dht-sensor");
import * as sensor_config from "../sensor";

/**
 * Handles registration of sensor objects.
 */
export class SensorThingsController extends SensorSourceController {

    private _thing: Thing;
    private _sensorsArray: Sensor[] = [];
    private _featureOfInterest: FeatureOfInterest;

    private _airQualitySensor: sensor_config.AirQualitySensor;
    private _soundSensor: sensor_config.SoundSensor;
    private _particulateSensor: sensor_config.NovaParticulateSensor;

    private _dataStore = new Map<Uuid, CoatyObject>();

    /**
     * Initialize the sensors right after coaty starts to run
     */
    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        this._airQualitySensor = new sensor_config.AirQualitySensor();
        this._soundSensor = new sensor_config.SoundSensor();
        this._particulateSensor = new sensor_config.NovaParticulateSensor();

        this._createObjects();
        this._observeDiscover();
        this._observeDiscoveryAll();

        NodeUtils.logInfo(`${this._thing.name} ID: ${this._thing.objectId}`);
    }

    /**
     * Create an observation
     * @param container
     * @param value
     * @param resultQuality
     * @param validTime
     * @param parameters
     * @protected
     */
    protected createObservation(
        container: SensorContainer,
        value: any,
        resultQuality?: string[],
        validTime?: TimeInterval,
        parameters?: { [key: string]: any },
    ): Observation {
        return super.createObservation(
            container,
            this._observation(container.sensor.objectId),
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId,
        );
    }


    /**
     * Initialize the IoT thing, sensors and featureOfInterest objects and advertise them
     * @private
     */
    private _createObjects() {
        this._sensorsArray = [];

        // describe the IoT thing
        this._thing = {
            name: "Environment monitoring Thing",
            objectId: "d37695f9-8eda-40ce-a2b2-0298abf137c6",
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            parentObjectId: this.container.identity.objectId,
            coreType: "CoatyObject",
            description: "An IoT device with multiple sensors",
            // locationId: this._featureOfInterest.objectId,
        };

        // advertise the IoT thing
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        // relate sensors to the IoT thing
        this._registerSensor(sensor_config.humiditySensorConfig(this._thing.objectId));
        this._registerSensor(sensor_config.temperatureSensorConfig(this._thing.objectId));
        this._registerSensor(this._airQualitySensor._getSensorConfig(this._thing.objectId));
        this._registerSensor(this._soundSensor._getSensorConfig(this._thing.objectId));
        this._registerSensor(this._particulateSensor._getSensorConfig(this._thing.objectId));

        // initialize a featureOFInterest(location) object for the thing
        this._featureOfInterest = {
            name: "Location",
            objectId: "0814c659-e3cf-4246-a300-7c44a3698be9",
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
                building: {
                    name: "FOR",
                    address: "Guerickestr 25, 80805 München",
                },
                floor: "3",
                room: "Labs",
            },
        };

        // advertise the featureOfInterest
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
    }

    /**
     * register a given sensor in coaty
     * @param sensor
     * @private
     */
    private _registerSensor(sensor: Sensor) {
        this._dataStore.set(sensor.objectId, sensor);
        this._sensorsArray.push(sensor);
        this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
    }

    /**
     * Respond to on-demand discovery requests from the app so sensors appear
     * without requiring a thing restart.
     * @private
     */
    private _observeDiscoveryAll() {
        this.communicationManager
            .observeRaw(process.env.TOPIC_REQUEST_DISCOVERY_ALL)
            .subscribe(() => {
                this._sensorsArray.forEach(sensor => {
                    const payload = {
                        sensor: {
                            name: sensor.name,
                            objectId: sensor.objectId,
                            thing_objectId: this._thing.objectId,
                            thing_name: this._thing.name,
                            source: this._thing.objectId,
                            unitOfMeasurement_name: (sensor.unitOfMeasurement as any).name,
                            description: sensor.description,
                            parentObjectId: sensor.parentObjectId,
                        },
                        location: this._featureOfInterest.metadata,
                    };
                    this.communicationManager
                        .publishRaw(process.env.TOPIC_RESPONSE_DISCOVERY_ALL, JSON.stringify(payload));
                });
            });
    }

    /**
     * Observer/discover IoT things, sensors and featureOfInterest objects
     * @private
     */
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

    /**
     * Read observations from sensors
     * @param sensorId
     * @private
     */
    private _observation(sensorId: string): number {
        const metricIndex = this._sensorsArray.findIndex(s => s.objectId === sensorId);
        switch (metricIndex) {
            case 0:
                return dhtSensorDriver.read(22, 4).humidity;
            case 1:
                return dhtSensorDriver.read(22, 4).temperature;
            case 2:
                return this._airQualitySensor._getValue();
            case 3:
                return this._soundSensor._getValue();
            case 4:
                return this._particulateSensor._getValue();
            default:
                throw new TypeError("There are only 5 metrics. Got index " + metricIndex);
        }

    }
}
