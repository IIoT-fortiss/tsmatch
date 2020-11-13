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
import * as sen from "node-dht-sensor";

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
            parentObjectId: this.container.identity.objectId,
            coreType: "CoatyObject",
            description: "A device that can measure the air quality",
            // locationId: this._featureOfInterest.objectId,
        };
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const humiditySensor: Sensor = {
            name: "Humidity Sensor ",
            objectId: "73d280a6-103e-4762-8436-da0381b8d698",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring the relative humidity levels`,
            unitOfMeasurement: {
                name: "percentage",
                symbol: "%",
                definition: "http://qudt.org/schema/qudt/qudt:integerPercentage",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Humidity",
                description: "The relative humidity in the air ",
                definition: "http://qudt.org/vocab/quantitykind/RelativeHumidity",
            },
            parentObjectId: this._thing.objectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };
        this._dataStore.set(humiditySensor.objectId, humiditySensor);
        this._sensorsArray.push(humiditySensor);
        this.registerSensor(humiditySensor, new MockSensorIo(), "channel", this.options.monitoringInterval);

        const tempSensor: Sensor = {
            name: "Temperature Sensor",
            objectId: "f0b82b67-4379-4752-b632-c5ac1ccb8748",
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
                building: "INNOVENT production",
                floor: "1",
                room: "003",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
        // Register Sensor with SensorSourceController.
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
        console.log(sen.read(22, 4).humidity, " -- ", sen.read(22, 4).temperature);
        switch (metricIndex) {
            case 0:
                return sen.read(22, 4).humidity;
            case 1:
                return sen.read(22, 4).temperature;
            default:
                throw new TypeError("There are only three metrics. Got index " + metricIndex);
        }
    }
}
