import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";

export class SoundSensor {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }

    public _getSensorConfig(parentObjectId: string) {
        const soundSensor: Sensor = {
            name: "Sound Sensor ",
            objectId: "cf6278f8-1ee7-4f05-99d9-3d9109b08a86",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring sound intensity`,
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

    private _listenSensorData() {
        const soundSensor = spawn("python", [__dirname + "/../../driver/grove_sound_sensor.py", "0"]);
        soundSensor.stdout.on("data", (data) => {
            this._value = parseFloat(new Buffer(data).toString());
        });
    }
}
