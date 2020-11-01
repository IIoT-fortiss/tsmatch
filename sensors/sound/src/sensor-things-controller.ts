/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – bnouhanna@fortiss.org
 * @version 1.0
 * specify the controller for the IoT Thing coaty agent based on the sensorSource controller
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { AdvertiseEvent, CoatyObject, ResolveEvent, TimeInterval, Uuid } from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";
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
import {spawn} from "child_process";

/**
 * Handles registration of temperature objects.
 */
export class SensorThingsController extends SensorSourceController {

    private _thing: Thing;
    private _sensorsArray: Sensor[] = [];
    private _featureOfInterest: FeatureOfInterest;

    private _dataStore = new Map<Uuid, CoatyObject>();
    private _value = 0;

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._listenSensorData();
        this._createObjects(this.options.answers);
        this._observeDiscover();

        NodeUtils.logInfo(`${this._thing.name} ID: ${this._thing.objectId}`);

    }
    // onCommunicationManagerStopping() {
    //     super.onCommunicationManagerStopping();
    //     this.communicationManager.onDispose();
    // }


    protected createObservation(
        container: SensorContainer,
        value: any,
        resultQuality?: string[],
        validTime?: TimeInterval,
        parameters?: { [key: string]: any; }): Observation {
        return super.createObservation(
            container,
            this._value,
            // this._getMetricResult(container.temperature.objectId),
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId);
    }
    private _createObjects(answers: { metrics: string[], deviceName: string, roomName: string }) {
        this._sensorsArray = [];
        this._thing = {
            name: "Sound Thing",
            objectId: "d946898c-89d8-4004-84c4-6da172db4e79",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            coreType: "CoatyObject",
            description: "A device that can measure sound intensity",
            // locationId: this._featureOfInterest.objectId,
        };
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const sensor: Sensor = {
            name: "CO2 Sensor ",
            objectId: "73d280a6-103e-4762-8436-da0381b8d698",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring sound intensity`,
            unitOfMeasurement: {
                name: "Parts per million",
                symbol: "PPM",
                definition: "http://groups.molbiosci.northwestern.edu/holmgren/Glossary/Definitions/Def-P/parts_per_million.html",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Sound intensity",
                description: "The intensity of sound",
                definition: "https://wiki.seeedstudio.com/Grove-Sound_Sensor/",
            },
            parentObjectId: this._thing.objectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };
        this._dataStore.set(sensor.objectId, sensor);

        this._featureOfInterest = {
           name: "Location" ,
           objectId: "69bb8c42-247a-41e1-8347-66c7d9d16bd5",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
               building: "WOM production",
                floor: "Area2",
                room: "003",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
         // Register Sensor with SensorSourceController.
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

    private _listenSensorData() {
        const airQualitySensor = spawn("python3.8", [__dirname + "/../driver/grove_sound_sensor.py"]);
        airQualitySensor.stdout.on("data", (data) => {
            console.log("Sound:" + data.toString());
            this._value = data;
        });
    }
}
