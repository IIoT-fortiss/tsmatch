import { AdvertiseEvent, Components, Configuration, Container, CoreTypes, IoContext, Runtime } from "@coaty/core";
import { BasicIoRouter } from "@coaty/core/io-routing";
import { NodeUtils } from "@coaty/core/runtime-node";
import {
    EncodingTypes,
    FeatureOfInterest,
    ObservationTypes,
    Sensor,
    SensorDefinition,
    SensorSourceController,
    SensorThingsTypes,
    Thing,
} from "@coaty/core/sensor-things";

import {
    OpcuaIoActorController,
    OpcuaIoSourceController,
    OpcuaIoSourceOptions,
    OpcuaMqttController,
    OpcuaMqttOptions,
    OpcuaOptions,
    OpcuaRemoteOperationController,
    OpcuaSensorIo,
    OpcuaSensorOptions,
    OpcuaSensorThingsController,
} from "@coaty/connector.opcua";

import { agentInfo } from "./agent.info";

/* Options specifying OPC UA data sources */

const producerNamespaceUri = "urn:NodeOPCUA-Server-default";

const opcuaOptions: OpcuaOptions = {
    endpointUrl: "opc.tcp://localhost:4334/UA/Producer",
    connectionOptions: {
        // To enable endpoint matching against localhost, set this option to
        // false.
        endpoint_must_exist: false,

        // Extend session lifetime for unsecured connection to maximum UInt32 to
        // prevent premature session expiration after 40secs.
        defaultSecureTokenLifetime: 4294967295,

        // Only needed for OPC UA clients that do not monitor OPC UA items (see
        // OpcuaIoActorController).
        keepSessionAlive: true,
    },
    dataSources: {
        // AnalogItemType Temperature of Object node device PLC2.
        "PLC2.Temperature": {
            nodeIdentifier: { namespaceUri: producerNamespaceUri, identifierWithType: "s=temperature" },
            shouldMonitorItem: true,
            monitoringParameters: {
                samplingInterval: 1000,
            },
        },
        // Object node for device PLC2 providing the AlertTemperature method.
        "PLC2": {
            browsePath: {
                rootNode: "RootFolder",
                relativePath: `/Objects/[${producerNamespaceUri}]:S7-1500 PLC 2`,
            },
        },
    },
};

/* Options for OpcuaIoSourceController */

const opcuaIoSourceOptions: OpcuaIoSourceOptions = {
    ...opcuaOptions,
    ioSources: {
        "PLC2.Temperature": {
            name: "S7-1500 PLC 2.Temperature",
            objectId: Runtime.newUuid(),
            objectType: CoreTypes.OBJECT_TYPE_IO_SOURCE,
            coreType: "IoSource",
            valueType: "plc.Temperature[Double.DEGC]",
        },
    },
};

/* Options for OpcuaMqttController */

const opcuaMqttOptions: OpcuaMqttOptions = {
    ...opcuaOptions,
    topics: {
        "PLC2.Temperature": "opcua/plc2/temperature",
    },
};

/* Options for OpcuaSensorThingsController */


const thingPlc2: Thing = {
    name: "PLC2",
    objectId: Runtime.newUuid(),
    objectType: SensorThingsTypes.OBJECT_TYPE_THING,
    coreType: "CoatyObject",
    description: "Thing PLC2",
};

const sensorPlc2Temperature: Sensor = {
    objectId: Runtime.newUuid(),
    parentObjectId: thingPlc2.objectId,
    coreType: "CoatyObject",
    objectType: SensorThingsTypes.OBJECT_TYPE_SENSOR,
    name: "S7-1500 PLC 2.Temperature",
    description: "S7-1500 PLC 2.Temperature",
    unitOfMeasurement: {
        name: "DegreeCelsius",
        symbol: "degC",
        definition: "http://www.qudt.org/qudt/owl/1.0.0/unit/Instances.html#DegreeCelsius",
    },
    observationType: ObservationTypes.MEASUREMENT,
    observedProperty: {
        name: "Temperature",
        description: "OPC UA Analog Item Temperature",
        definition: "",
    },
    encodingType: EncodingTypes.UNDEFINED,
    metadata: {},
};


const sensorDefinitions: SensorDefinition[] = [
    {
        io: OpcuaSensorIo,
        observationPublicationType: "none",
        sensor: sensorPlc2Temperature,
    },
];

const opcuaSensorOptions: OpcuaSensorOptions = {
    ...opcuaOptions,
    sensorIds: {
        "PLC2.Temperature": sensorPlc2Temperature.objectId,
    },
};

class SensorThingsController extends SensorSourceController {
    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._createFeatureOfInterest();
    }
    protected _createFeatureOfInterest() {
        const featureofinterestPlc2Temperature: FeatureOfInterest = {
            name: "Location" ,
            objectId: Runtime.newUuid(),
            objectType: SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST,
            coreType: "CoatyObject",
            description: "The location of the Thing",
            encodingType: EncodingTypes.UNDEFINED,
            parentObjectId: thingPlc2.objectId,
            metadata: {
                building: "WOM production",
                floor: "Area2",
                room: "001",
            },
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(featureofinterestPlc2Temperature));
    }
}

/* Producer agent components and configuration */

const components: Components = {
    controllers: {
        BasicIoRouter,
        OpcuaIoSourceController,
        OpcuaIoActorController,
        OpcuaMqttController,
        OpcuaSensorThingsController,
        OpcuaRemoteOperationController,
        SensorThingsController,
    },
};

const configuration: Configuration = {
    common: {
        agentInfo,
        agentIdentity: { name: "Producer-Agent" },
        ioContextNodes: {
            "Producer-Consumer-Context": {
                ioSources: Object.values(opcuaIoSourceOptions.ioSources),
            },
        },
    },
    communication: {
        brokerUrl: "mqtt://localhost:1883",
        namespace: "coaty.demonstartor2",
        shouldAutoStart: true,
    },
    controllers: {
        SensorThingsController: {
            monitoringInterval: 5000,
        },
        BasicIoRouter: {
            ioContext: {
                name: "Producer-Consumer-Context",
                coreType: "IoContext",
                objectType: CoreTypes.OBJECT_TYPE_IO_CONTEXT,
                objectId: Runtime.newUuid(),
            } as IoContext,
        },
        OpcuaIoSourceController: {
            opcuaIoSourceOptions,
        },
        OpcuaIoActorController: {
            // opcuaIoActorOptions,
            objectDataSource: {
                browsePath: {
                    rootNode: "RootFolder",
                    relativePath: `/Objects/[${producerNamespaceUri}]:S7-1500 PLC 2`,
                },
            },
        },
        OpcuaMqttController: {
            opcuaMqttOptions,
        },
        OpcuaSensorThingsController: {
            things: [thingPlc2],
            sensors: sensorDefinitions,
            opcuaSensorOptions,
        },
    },
};

/* Producer agent start up */

const container = Container.resolve(components, configuration);

NodeUtils.logCommunicationState(container);
