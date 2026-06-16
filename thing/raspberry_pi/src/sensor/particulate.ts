/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Particle sensor description
 */

import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";

/**
 * Describes the particulate sensor and runs the sensor driver to read observations
 */
export class NovaParticulateSensor {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }


    /**
     * describe the particulate sensor
     * @param parentObjectId: IoT thing object ID
     */
    public _getSensorConfig(parentObjectId: string) {
        const airQualitySensor: Sensor = {
            name: "Nova particulate sensor",
            objectId: "29e7e27e-36c5-422a-8628-713e408d4dd2",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Nova SDS011 laser particulate sensor connected via USB serial (ttyUSB0) on the Raspberry Pi`,
            unitOfMeasurement: {
                name: "Microgram per meter cube",
                symbol: "µg/m3",
                definition: "https://www.eea.europa.eu/themes/air/air-quality/resources/glossary/g-m3#:~:text=The%20concentration%20of%20an%20air,meter%20air%20or%20%C2%B5g%2Fm3.",
            },
            observationType: ObservationTypes.MEASUREMENT,
            observedProperty: {
                name: "Particulate density sensor",
                description: "Collects particulates in the air and measures density",
                definition: "https://aqicn.org/sensor/sds011/",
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
            const tick = () => { this._value = 5 + Math.random() * 20; };
            tick();
            setInterval(tick, 5000);
            return;
        }
        const proc = spawn("python3", [__dirname + "/../../driver/nova_particulate_sensor.py"]);
        proc.stdout.on("data", (data) => {
            const parsed = parseFloat(Buffer.from(data).toString());
            if (!isNaN(parsed)) this._value = parsed;
        });
        proc.stderr.on("data", (data) => {
            console.error("[Particulate driver]", Buffer.from(data).toString().trim());
        });
        proc.on("close", (code) => {
            if (code !== 0) console.error("[Particulate driver] exited with code", code);
        });
    }
}
