/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Describes the temperature sensor
 */

import {ObservationTypes, Sensor, SensorEncodingTypes, SensorThingsTypes} from "@coaty/core/sensor-things";

/**
 * Describes the temperature sensor
 * @param parentObjectId: IoT thing object ID
 */
export default function getTemperatureSensorConfig(parentObjectId: string) {
    const temperatureSensor: Sensor = {
        name: "Temperature Sensor",
        objectId: "0c0db791-2901-4995-803b-6a6a93410561",
        objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
        coreType: "CoatyObject",
        description: `DHT22 digital temperature sensor connected via GPIO pin 4 on the Raspberry Pi`,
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
