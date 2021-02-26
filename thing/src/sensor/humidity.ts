import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";
import { v4 as uuidv4 } from "uuid";

export default function getHumiditySensorConfig(parentObjectId: string) {
    const humiditySensor: Sensor = {
        name: "Humidity Sensor",
        objectId: uuidv4(),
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

