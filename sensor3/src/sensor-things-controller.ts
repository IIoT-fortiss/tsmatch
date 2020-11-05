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

/**
 * Handles registration of sensor objects.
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
            // Math.random() * 100,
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
            objectId: "d946898c-89d8-4004-84c4-6da172db4e79",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            coreType: "CoatyObject",
            description: "A device that can measure the air quality",
            // locationId: this._featureOfInterest.objectId,
        };
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const co2Sensor: Sensor = {
            name: "CO2 Sensor ",
            objectId: "73d280a6-103e-4762-8436-da0381b8d698",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring CO2 levels`,
            unitOfMeasurement: {
                name: "Parts per million",
                symbol: "PPM",
                definition: "http://groups.molbiosci.northwestern.edu/holmgren/Glossary/Definitions/Def-P/parts_per_million.html",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "CO2 concentration",
                description: "The concentration of CO2 in the air ",
                definition: "https://www.co2meter.com/blogs/news/15164297-co2-gas-concentration-defined",
            },
            parentObjectId: this._thing.objectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };
        this._dataStore.set(co2Sensor.objectId, co2Sensor);
        this._sensorsArray.push(co2Sensor);
        this.registerSensor(co2Sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);

        const tempSensor: Sensor = {
            name: "Temperature Sensor",
            objectId: "f0b82b67-4379-4752-b632-c5ac1ccb8748",
            // objectId: this.runtime.newUuid(),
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
                definition: "https://www.co2meter.com/blogs/news/15164297-co2-gas-concentration-defined",
            },
            parentObjectId: this._thing.objectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };
        this._dataStore.set(tempSensor.objectId, tempSensor);
        this._sensorsArray.push(tempSensor);
        this.registerSensor(tempSensor, new MockSensorIo(), "channel", this.options.monitoringInterval);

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
        this._thing.parentObjectId = this.container.identity.objectId;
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
        // console.log(metricIndex);
        switch (metricIndex) {
            case 0:
                return 0;
            case 1:
                return 120;
            default:
                throw new TypeError("There are only three metrics. Got index " + metricIndex);
        }
    }
}
