import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";
import { v4 as uuidv4 } from "uuid";

export class AirQualitySensor {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }

    public _getSensorConfig(parentObjectId: string) {
        const airQualitySensor: Sensor = {
            name: "CO2 Sensor",
            objectId: uuidv4(),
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
            parentObjectId: parentObjectId,
            encodingType: SensorEncodingTypes.UNDEFINED,
            metadata: {},
        };

        return airQualitySensor;
    }

    public _getValue() {
        return this._value;
    }

    private _listenSensorData() {
        const airQualitySensor = spawn("python", [__dirname + "/../../driver/grove_air_quality_sensor.py", "0"]);
        airQualitySensor.stdout.on("data", (data) => {
            this._value = parseFloat(new Buffer(data).toString());
        });
    }
}
