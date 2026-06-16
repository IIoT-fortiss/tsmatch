/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Sound/Noise sensor description and sensor readings
 */

import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";

/**
 * Describes the Grove sound/noise sensor and runs the sensor driver to read observations
 */
export class SoundSensor {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }

    /**
     * describe the sound/noise sensor
     * @param parentObjectId
     */
    public _getSensorConfig(parentObjectId: string) {
        const soundSensor: Sensor = {
            name: "Sound Sensor",
            objectId: "908d9368-e4d4-48dd-bed9-00778c960927",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Grove Sound Sensor (analog microphone) connected to ADC channel 0 on the Grove Base Hat via I2C on the Raspberry Pi`,
            unitOfMeasurement: {
                name: "Decibels",
                symbol: "dB",
                definition: "https://en.wikipedia.org/wiki/Decibel",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Sound intensity",
                description: "The intensity of sound",
                definition: "https://wiki.seeedstudio.com/Grove-Sound_Sensor/",
            },
            parentObjectId: parentObjectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };

        return soundSensor;
    }

    public _getValue() {
        return this._value;
    }

    private _listenSensorData() {
        if (process.env.SYNTHETIC === "true") {
            const tick = () => { this._value = 30 + Math.random() * 30; };
            tick();
            setInterval(tick, 5000);
            return;
        }
        const proc = spawn("python3", [__dirname + "/../../driver/grove_sound_sensor.py", "0"]);
        proc.stdout.on("data", (data) => {
            const parsed = parseFloat(Buffer.from(data).toString());
            if (!isNaN(parsed)) this._value = parsed;
        });
        proc.stderr.on("data", (data) => {
            console.error("[Sound driver]", Buffer.from(data).toString().trim());
        });
        proc.on("close", (code) => {
            if (code !== 0) console.error("[Sound driver] exited with code", code);
        });
    }
}
