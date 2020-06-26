/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import { AdvertiseEvent, CoatyObject, TimeInterval, Uuid} from "@coaty/core";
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
 * Handles registration and discovery of sensor objects.
 */
export class SensorThingsController extends SensorSourceController {

    private _thing: Thing;
    private _sensorsArray: Sensor[] = [];
    private _featureOfInterest: FeatureOfInterest;
    // private _location: Location;

    /** 
     * Store all sensor things objects of the system.
     * All objects are stored in only one array to simplify object retrieval by discover.
     * Observations should not be stored in dataStore because they are not relevant once they have been sent
     */
    private _dataStore = new Map<Uuid, CoatyObject>();

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._createObjects(this.options.answers);

        NodeUtils.logInfo(`${this._thing.name} ID: ${this._thing.objectId}`);

        // this._observeDiscover();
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
            // this._getMetricResult(container.sensor.objectId),
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId);
    }

    /**
     * Subscribe to discover events and resolve it if the discovered id is in the datastore.
     * 
     * There are two types of discover events that are considered. Discover event with an
     * objectId (to find any sensor things object) and the discover event for Things (used
     * by ThingsController to find all the things in the system).
     */
    /**
     * private _observeDiscover() {
     * this.communicationManager.observeDiscover()
     * .subscribe(event => {
     *  if (event.data.isDiscoveringObjectId) {
     * if (this._dataStore.has(event.data.objectId)) {
     * event.resolve(ResolveEvent.withObject(this._dataStore.get(event.data.objectId)));
     * }
     * } else if (event.data.isObjectTypeCompatible(SensorThingsTypes.OBJECT_TYPE_THING)) {
     * event.resolve(ResolveEvent.withObject(this._thing));
     * }
     *  });
     * }
     * Creates a single Thing and FeatureOfInterest, and a Sensor for each metric. 
     */
    private _createObjects(answers: { metrics: string[], deviceName: string, roomName: string }) {
        this._sensorsArray = [];
        this._thing = {
            name: "Air QUality Thing",
            objectId: this.runtime.newUuid(),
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
            name: "CO2 Sensor ",
            objectId: this.runtime.newUuid(),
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
        this._dataStore.set(sensor.objectId, sensor);

        this._featureOfInterest = {
           name: "Location" ,
            objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: this._thing.objectId,
            metadata: {
               building: "fortiss",
                floor: "ground floor",
                room: "003",
            },
        };
        this._dataStore.set(this._featureOfInterest.objectId, this._featureOfInterest);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._featureOfInterest));
         // Register Sensor with SensorSourceController.
        this._sensorsArray.push(sensor);
        this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
    }
}
