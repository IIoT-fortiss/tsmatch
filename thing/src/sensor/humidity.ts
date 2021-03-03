import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";

export default function getHumiditySensorConfig(parentObjectId: string) {
    const humiditySensor: Sensor = {
        name: "Humidity Sensor",
        objectId: "bd646abd-da05-4b4b-800f-945096ae1cda",
        objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
        coreType: "CoatyObject",
        description: `Sensor measuring the relative humidity levels`,
        unitOfMeasurement: {
            name: "percentage",
            symbol: "%",
            definition: "http://qudt.org/schema/qudt/qudt:integerPercentage",
        },
        observationType: ObservationTypes.MEASUREMENT,
        observedProperty: {
            name: "Humidity",
            description: "The relative humidity in the air ",
            definition: "http://qudt.org/vocab/quantitykind/RelativeHumidity",
        },
        parentObjectId: parentObjectId,
        encodingType: SensorEncodingTypes.UNDEFINED,
        metadata: {},
    };

    return humiditySensor;
}

