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
export class AirQualitySensor {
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
            name: "CO2 Sensor",
            objectId: "78787fe1-e39e-4f23-b2ae-60d9aa857f9c",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Grove Air Quality Sensor (analog) connected to ADC channel 0 on the Grove Base Hat via I2C on the Raspberry Pi`,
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
     * Run sensor driver to read observation data (real hardware), or generate
     * synthetic values when SYNTHETIC=true.
     * @private
     */
    private _listenSensorData() {
        if (process.env.SYNTHETIC === "true") {
            const tick = () => { this._value = 350 + Math.random() * 150; };
            tick();
            setInterval(tick, 5000);
            return;
        }
        const proc = spawn("python3", [__dirname + "/../../driver/grove_air_quality_sensor.py", "0"]);
        proc.stdout.on("data", (data) => {
            const parsed = parseFloat(Buffer.from(data).toString());
            if (!isNaN(parsed)) this._value = parsed;
        });
        proc.stderr.on("data", (data) => {
            console.error("[AirQuality driver]", Buffer.from(data).toString().trim());
        });
        proc.on("close", (code) => {
            if (code !== 0) console.error("[AirQuality driver] exited with code", code);
        });
    }
}
