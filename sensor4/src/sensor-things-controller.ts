/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – bnouhanna@fortiss.org
 * @version 1.0
 * generate the coaty agent for the IoT thing based on sensorThings controller
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { AdvertiseEvent, CoatyObject, ResolveEvent, TimeInterval, Uuid} from "@coaty/core";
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
    // private _location: Location;

    private _dataStore = new Map<Uuid, CoatyObject>();

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._createObjects(this.options.answers);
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
            Math.random() * 100,
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId);
    }
    private _createObjects(answers: { metrics: string[], deviceName: string, roomName: string }) {
        this._sensorsArray = [];
        this._thing = {
            name: "Air QUality Thing",
            objectId: "77ff75f3-814c-4a75-97c2-d0fae7641184",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            coreType: "CoatyObject",
            description: "A device that can measure the air quality",
        };
        // this._location = {
        //    name: "fortiss",
        //    objectId: this.runtime.newUuid(),
        //    objectType: CoreTypes.OBJECT_TYPE_LOCATION,
        //    coreType: "Location",
        //    locationId :  this.runtime.newUuid(),
        //    geoLocation : {
        //        coords : {
        //           latitude :  1222,
        //           longitude: 2333,
        //           accuracy: 2,
        //        },
        //        timestamp : 22333333,
        //    },
        // };
        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const sensor: Sensor = {
            name: "Temperature Sensor",
            objectId: "b0b02e68-feaf-4774-a645-f450ad9bef49",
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
        this._dataStore.set(sensor.objectId, sensor);

        this._featureOfInterest = {
           name: "Location" ,
           objectId: "725386ce-801c-4805-8ab8-1efb32cb8032",
            // objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
               building: "WOM production",
                floor: "Area1",
                room: "004",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
         // Register Sensor with SensorSourceController.
        this._sensorsArray.push(sensor);
        this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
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
}
