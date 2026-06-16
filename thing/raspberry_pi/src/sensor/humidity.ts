/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Humidity sensor description
 */

import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";

/**
 * Describes the humidity sensor
 * @param parentObjectId: IoT thing object ID
 */
export default function getHumiditySensorConfig(parentObjectId: string) {

    /**
     * describe the humidity sensor
     */
    const humiditySensor: Sensor = {
        name: "Humidity Sensor",
        objectId: "bd646abd-da05-4b4b-800f-945096ae1cda",
        objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
        coreType: "CoatyObject",
        description: `DHT22 digital humidity sensor connected via GPIO pin 4 on the Raspberry Pi`,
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

