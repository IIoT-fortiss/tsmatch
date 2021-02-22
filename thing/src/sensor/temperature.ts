import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";

export default function getTemperatureSensorConfig(parentObjectId: string) {
    const temperatureSensor: Sensor = {
        name: "Temperature Sensor",
        objectId: "f0b82b67-4379-4752-b632-c5ac1ccb8748",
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
