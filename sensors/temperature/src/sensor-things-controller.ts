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
import * as sen from "node-dht-temperature";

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
            sen.read(22, 4).temperature,
            resultQuality,
            validTime,
            parameters,
            this._featureOfInterest.objectId);
    }

    /**
     * This function creates a Thing object with a set of sensors, and a feature of interest
     * Regsiter the temperature object
     * Advertize all objects as events
     */
    private _createObjects(answers: { metrics: string[], deviceName: string, roomName: string }) {
        this._sensorsArray = [];
        this._thing = {
            name: "Temperature and Humidity",
            objectId: this.runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_THING,
            coreType: "CoatyObject",
            description: "A device that can measure the temperature and humidity",
        };

        this._dataStore.set(this._thing.objectId, this._thing);
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this._thing));

        const sensor: Sensor = {
            name: "Temperature Sensor ",
            objectId: this.runtime.newUuid(),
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
        // this._dataStore.set(sensor1.objectId, sensor1);

        this._featureOfInterest = {
            name: "Location",
            objectId: this.runtime.newUuid(),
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
        // this._sensorsArray.push(sensor1);
        this.registerSensor(sensor, new MockSensorIo(), "channel", this.options.monitoringInterval);
        // this.registerSensor(sensor1, new MockSensorIo(), "channel", this.options.monitoringInterval);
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
