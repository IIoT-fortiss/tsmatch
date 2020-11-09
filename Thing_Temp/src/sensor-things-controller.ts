/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * specify the controller for the IoT Thing coaty agent based on the sensorSource controller
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */
// ************** To-Do
// ** Adjust the BROKER URL & Username/Password
// ** Adjust the _featureOfInterest to the location of the use case
// ** Check if all file in the driver file is required to read temperature values 


import {AdvertiseEvent, CoatyObject, ResolveEvent, TimeInterval, Uuid} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {
    EncodingTypes,
    FeatureOfInterest,
    MockSensorIo,
    Observation,
    ObservationTypes,
    Sensor,
    SensorContainer,
    SensorEncodingTypes,
    SensorSourceController,
    SensorThingsTypes,
    Thing,
} from "@coaty/core/sensor-things";
import * as sen from "node-dht-sensor";


/**
 * Handles registration of temperature object.
 */
export class SensorThingsController extends SensorSourceController {
    private _thing: Thing;
    private _sensorsArray: Sensor[] = [];
    private _featureOfInterest: FeatureOfInterest;
    private _dataStore = new Map<Uuid, CoatyObject>();

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._createObjects();
        this._observeDiscover();
        this._listenSensorData();

        NodeUtils.logInfo(`${this._thing.name} ID: ${this._thing.objectId}`);

    }

    // protected createObservation(
    //     container: SensorContainer,
    //     value: any,
    //     resultQuality?: string[],
    //     validTime?: TimeInterval,
    //     parameters?: { [key: string]: any; }): Observation {
    //     return super.createObservation(
    //         container,
    //         sen.read(22, 4).temperature,
    //         resultQuality,
    //         validTime,
    //         parameters,
    //         this._featureOfInterest.objectId);
    // }
    protected createObservation(
        container: SensorContainer,
        value: any,
        resultQuality?: string[],
        validTime?: TimeInterval,
        parameters?: { [key: string]: any; }): Observation {
        const obs = super.createObservation(
        container,
        value.result,
        resultQuality,
        validTime,
        parameters);
        // Use the real time provided by the external sensor measurement.
        obs.resultTime = obs.phenomenonTime = value.resultTime;
        return obs;
       }

    /**
     * This function creates a Thing object with a set of sensors, and a feature of interest
     * Regsiter the temperature object
     * Advertize all objects as events
     */
    private _createObjects() {
        this._sensorsArray = [];
        this._thing = {
            name: "Temperature and Humidity",
            objectId: "d4d85192-0b95-4dbf-b063-79c935a455ab",
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            parentObjectId: this.container.identity.objectId,
            coreType: "CoatyObject",
            description: "A device that can measure the temperature and humidity",
        };

        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const sensor: Sensor = {
            name: "Temperature Sensor ",
            objectId: "3d24888e-5a58-4430-9ce3-ffb4468721b4",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring tempearture values`,
            unitOfMeasurement: {
                name: "DegreeCelsius",
                symbol: "degC",
                definition: "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#DegreeCelsius",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Temperature",
                description: "The temeparture value in the environement ",
                definition: "http://qudt.org/vocab/quantitykind/Temperature",
            },
            parentObjectId: this._thing.objectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };
        this._dataStore.set(sensor.objectId, sensor);

        this._featureOfInterest = {
            name: "Location",
            objectId: "22366b1f-c803-49c6-a62b-22e622cb78b1",
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
                building: "WOM production",
                floor: "Area1",
                room: "001",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
        // Register Sensor with SensorSourceController.
        this._sensorsArray.push(sensor);
        this.registerSensor(sensor, new MockSensorIo(), "none");
        // this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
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
    // Invoke this method anytime an external sensor measurement is received.
    private publishExternalObservation(sensorObjectId: Uuid, timestamp: number, value: any) {
        // Write sensor data to MockIo so that publishChanneledObservation can use it.
        this.getSensorIo(sensorObjectId).write({ resultTime: timestamp, result: value});
        this.publishChanneledObservation(sensorObjectId);
    }

    private _listenSensorData() {
        const value = sen.read(22, 4).temperature;
        this.publishExternalObservation("3d24888e-5a58-4430-9ce3-ffb4468721b4", Date.now(), value );
    }

}
