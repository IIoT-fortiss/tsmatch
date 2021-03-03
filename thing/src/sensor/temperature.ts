import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";

export default function getTemperatureSensorConfig(parentObjectId: string) {
    const temperatureSensor: Sensor = {
        name: "Temperature Sensor",
        objectId: "0c0db791-2901-4995-803b-6a6a93410561",
        objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
        coreType: "CoatyObject",
        description: `Sensor measuring temperature values`,
        unitOfMeasurement: {
            name: "DegreeCelsius",
            symbol: "degC",
            definition: "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#DegreeCelsius",
        },
        observationType: ObservationTypes.MEASUREMENT,
        observedProperty: {
            name: "Temperature",
            description: "The temperature value in the environment ",
            definition: "http://qudt.org/vocab/quantitykind/Temperature",
        },
        parentObjectId: parentObjectId,
        encodingType: SensorEncodingTypes.UNDEFINED,
        metadata: {},
    };

    return temperatureSensor;
}
