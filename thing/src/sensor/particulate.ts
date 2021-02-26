import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import {spawn} from "child_process";

export class NovaParticulateSensor {
    _value: number = 0;

    constructor() {
        this._listenSensorData();
    }

    public _getSensorConfig(parentObjectId: string) {
        const airQualitySensor: Sensor = {
            name: "Nova particulate sensor",
            objectId: "29e7e27e-36c5-422a-8628-713e408d4dd2",
            objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
            coreType: "CoatyObject",
            description: `Sensor measuring CO2 levels`,
            unitOfMeasurement: {
                name: "Microgram per meter cube",
                symbol: "µg/m3",
                definition: "https://www.eea.europa.eu/themes/air/air-quality/resources/glossary/g-m3#:~:text=The%20concentration%20of%20an%20air,meter%20air%20or%20%C2%B5g%2Fm3.",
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
        const airQualitySensor = spawn("python", [__dirname + "/../../driver/nova_particulate_sensor.py", "0"]);
        airQualitySensor.stdout.on("data", (data) => {
            this._value = parseFloat(new Buffer(data).toString());
        });
    }
}
