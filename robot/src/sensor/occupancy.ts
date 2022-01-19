/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Describing an air quality sensor and reading data from it
 */

import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";

/**
 * Describes the Grove air quality sensor and runs the sensor driver to read observations
 */
export class Occupancy {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }

    /**
     * describe the air quality sensor
     * @param parentObjectId: IoT thing object ID
     */
    public _getSensorConfig(parentObjectId: string) {
        const airQualitySensor: Sensor = {
            name: "Camera sensor",
            objectId: "17f98945-4a78-41b0-84f0-bb9a4a807b13",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Camera sensor that is used to detect people in a video stream`,
            unitOfMeasurement: {
                name: "Occupancy",
                symbol: "?",
                definition: "A link to the definition",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Headcount",
                description: "The number of people",
                definition: "A link to the definition",
            },
            parentObjectId: parentObjectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };

        return airQualitySensor;
    }

    public _getValue() {
        return this._value;
    }

    /**
     * Run sensor driver to read observation data
     * @returns sensor observation data
     * @private
     */
    private _listenSensorData() {
        const airQualitySensor = spawn("python3", [__dirname + "/../../src/driver/occupancy/occupancy.py",
            "--model", __dirname + "/../../src/driver/occupancy/efficientdet_lite0.tflite"]);
        airQualitySensor.stdout.on("data", (data) => {
            this._value = parseFloat(Buffer.from(data).toString());
        });
    }
}
