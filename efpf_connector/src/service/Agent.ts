/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * creates coaty container for the TSMatch API
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {Components, Configuration, Container, CoreTypes, mergeConfigurations, Runtime, User} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {serviceConfigRaw} from "../shared/configRaw";
import {serviceConfig} from "../shared/config";
import {agentInfo} from "./agent.info";

import {EFPFController} from "./EFPFController";
import {TSMatchController} from "./TSMatchController";


const TSMatchComponents: Components = {
    controllers: {
        TSMatchController,
    },
};

const EFPFComponents: Components = {
    controllers: {
        EFPFController,
    },
};

const EFPFConfiguration: Configuration = mergeConfigurations(
    serviceConfigRaw(),
    {
        controllers: {
            EFPFController: {
                requestGenerationInterval: 10000,
            },
        },
    });

const TSMatchConfiguration: Configuration = mergeConfigurations(
    serviceConfig(agentInfo, "Service"),
    {
        common: {
            extra: {
                // The service user that acts as creator for task requests.
                serviceUser: {
                    objectId: Runtime.newUuid(),
                    objectType: CoreTypes.OBJECT_TYPE_USER,
                    coreType: "User",
                    name: "TSMatch API",
                } as User,
            },
        },
        controllers: {
            TSMatchController: {
                requestGenerationInterval: 10000,
            },
        },
    });


const TSMatchContainer = Container.resolve(TSMatchComponents, TSMatchConfiguration);
const EFPFContainer = Container.resolve(EFPFComponents, EFPFConfiguration);

NodeUtils.logCommunicationState(TSMatchContainer);
NodeUtils.logCommunicationState(EFPFContainer);

const tsmatchController = TSMatchContainer.getController<TSMatchController>("TSMatchController");
const efpfController = EFPFContainer.getController<EFPFController>("EFPFController");

// register tsmatch api tasks
tsmatchController.registerRaw(efpfController.rawObservable);
tsmatchController.unsubscribeRequestRaw(efpfController.deleteRequestObservable);
tsmatchController.GetAllSensorsRaw(efpfController.AllDiscoveredSensors);

efpfController.registerResponse(tsmatchController.responseObservable);
efpfController.registerResults(tsmatchController.resultsObservable);
efpfController.registerSensorDiscovery(tsmatchController.sensorDiscoveryObservable);
efpfController.registerSensorDeadvertise(tsmatchController.sensorDeadvertisedObservable);
efpfController.registerAllSensorDiscovery(tsmatchController.allSensorDiscoveryObservable);
