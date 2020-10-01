
import { AdvertiseEvent, Controller, TaskStatus } from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import * as colors from "colors";
import { Db } from "../shared/db";
import {modelTypes , ObservationResults, ServiceTaskRequest, ServieTaskRequestPriority} from "../shared/models";


// Generate a service request based on user input then advertize it as object request
export class TaskController extends Controller {
    serviceRequest;
    private _dbCtx: DbContext;
    // private _dataStore = new Map<Uuid, CoatyObject>();
    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._generateRequests();
        this._observeAdvertiseLog();
    }
    // Observe grouping events 
    private _observeAdvertiseLog() {
        console.log("|-----> Your request is being processed------------------------------------------------|");
        console.log("|--------------------------------------------------------------------------------------|");
        let groupings = [];
        let features = [];
        let sen;
        let serReq;
        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                this._dbCtx.findObjects("feature")
                .then(iterator => iterator.forBatch(feature => {
                    features = feature;
                    // console.log(features);
                }));
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                        console.log(groupings);
                    }))
                    .then(() => {
                        groupings.forEach((group, index) => {
                            if (group.name === "groupingNotPossible") {
                                console.log(colors.red("Mapping for <" + group.featureOfInterest + "> is not possible because there is no sensor mathcing the selected feature"));
                            } else {
                            console.log("|---------------------------------------------------------------------------------------|");
                            console.log("|-----> The response of your service request is:                  ----------------------|");
                            for (const grouping of group.grouping) {
                                // console.log("|-----> The grouping:     ", grouping, "                      ----------------------|");
                                for (const sensorObjectId of grouping.sensorObjectId) {
                                    this._dbCtx.findObjectById("sensor", sensorObjectId)
                                        .then(sensor => {
                                            sen = sensor;
                                            console.log("|********  Selected Sensor :                                ----------------------------|");
                                            console.log("|           +     Sensor name: ", colors.italic(sen.name), "--------------------------------------------|");
                                            for (const feature of features) {
                                                // console.log("Available features' parentObjectId: ", feature.parentObjectId);
                                                if (feature.parentObjectId === sen.thing.objectId) {
                                                    console.log("|           +     Sensor location: ", colors.italic(feature.metadata.room),
                                                    colors.italic(feature.metadata.floor), colors.italic(feature.metadata.building),  "---------------------------|");
                                                }
                                            }
                                        });
                                }
                                console.log("|---------------------------------------------------------------------------------------|");
                            }
                            this.communicationManager
                                // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
                                .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
                                // tslint:disable-next-line: no-shadowed-variable
                                .subscribe(event  => {
                                    // tslint:disable-next-line: max-line-length
                                    console.log("|---------------------------------------------------------------------------------------|");
                                    const j = event.data.object as ObservationResults;
                                    this._dbCtx.findObjectById("request", j.parentObjectId)
                                    .then(serRequ => {
                                        serReq = serRequ;
                                        // console.log("DB value", serReq);
                                        // tslint:disable-next-line: max-line-length
                                        console.log ("|--------> Average value: ", colors.yellow(j.results.toFixed(2)), colors.white(serReq.unitOfMeasurement), "         -----------------------|");
                                        // tslint:disable-next-line: max-line-length
                                        console.log ("|--------> Location :", j.grouping.buildingName, j.grouping.floorName , j.grouping.roomName, "          ------------------------------|");
                                        if (j.results >=  serReq.threshold) {
                                            console.log("|+++++++++++++++", colors.red( "!!!Notification!!!  the treshold value ("),
                                            colors.yellow(serReq.threshold.toString()), colors.red(") has been reached"), " -------|");
                                        }
                                    });
                                });
                            }
                       });
                    });
            });
    }
   // Generate the service request based on user inputs
    private _generateRequests() {
            this.serviceRequest = this._createRequest(this.options.answers);
            this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this.serviceRequest));
            this._dbCtx.insertObjects(Db.COLLECTION_REQUEST, this.serviceRequest, true);
            console.log("|-------------------------------------------------------------------------------------|");
            console.log("|-----> Your service request has been advertized: ------------------------------------|");
            console.log(this.serviceRequest);
    }

    /** 
     * Creates a new service request 
     */
    private _createRequest(answers: {
         FeatureOfInterest: string, unitOfMeasurement: string, Threshold: number, Location: string}): ServiceTaskRequest {
        return {
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_SERVICE_DESCRIPTION,
            coreType: "Task",
            name: `Service Description`,
            creatorId: this.runtime.commonOptions.extra.serviceUser.objectId,
            creationTimestamp: Date.now(),
            status: TaskStatus.Request,
            FeatureOfInterest: answers.FeatureOfInterest,
            unitOfMeasurement: answers.unitOfMeasurement ,
            threshold: answers.Threshold,
            Location: answers.Location,
            MQTTtopic: "updates",
            urgency: ServieTaskRequestPriority.Critical,
        };
    }
}
