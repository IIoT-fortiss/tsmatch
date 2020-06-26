
import { AdvertiseEvent, Controller, TaskStatus } from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import { NodeUtils } from "@coaty/core/runtime-node";
import {modelTypes , ObservationResults, ServiceTaskRequest, ServieTaskRequestPriority} from "../shared/models";



// Genrate a service request based on user input then advertize it as object request
export class TaskController extends Controller {

    // private static _taskCounter = 1;

    private _dbCtx: DbContext;
    // private _taskSnapshotController: TaskSnapshotController;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        // this._observeUpdateRequests();
        // this._observeAdvertiseTasks();
        this._generateRequests();
        this._observeAdvertiseLog();
    }
    private _observeAdvertiseLog() {
        NodeUtils.logInfo("-----> Your request is being processed ");
        let groupings = [];
        let features = [];
        let sen;
        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                this._dbCtx.findObjects("feature")
                .then(iterator => iterator.forBatch(feature => {
                    features = feature;
                }));
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                        // console.log("grouping retrieved: ", grouping);
                    }))
                    .then(() => {
                        groupings.forEach((group, index) => {
                            console.log("-----> Based on your request the following sensors have selected and grouped: ");
                            for (const grouping of group.grouping) {
                                for (const sensorObjectId of grouping.sensorObjectId) {
                                    this._dbCtx.findObjectById("sensor", sensorObjectId)
                                        .then(sensor => {
                                            sen = sensor;
                                            console.log("  ***** grouping is:  ");
                                            console.log(" *  Selected Sensor: ");
                                            console.log("     + Sensor Name: ", sen.name);
                                            for (const feature of features) {
                                                // console.log("Available features' parentObjectId: ", feature.parentObjectId);
                                                if (feature.parentObjectId === sen.thing.objectId) {
                                                    console.log("     + Sensor location: \n     -room:  ", feature.metadata.room ,
                                                     "\n     -floor: " , feature.metadata.floor,
                                                      "\n     -building: ", feature.metadata.building);
                                                }
                                            }
                                        });
                                }
                            }
                            this.communicationManager
                                // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
                                .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
                                // tslint:disable-next-line: no-shadowed-variable
                                .subscribe(event  => {
                                    const v = event.data.object;
                                    const j = v as ObservationResults;
                                    console.log ("averages value is:", j.results);
                                    console.log ("Single values are:", j.grouping);
                                });
                       });
                    });
            });
    }
   // Generate the service request based on user inputs
    private _generateRequests() {
            const request = this._createRequest(this.options.answers);
            this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(request));
                // .then(() => NodeUtils.logEvent(`Request advertised: ${request.name}`, "ADVERTISE", "Out"));
                // .catch(error => this.logError(error, "Failed to advertise new task", LogTags.LOG_TAG_DB, LogTags.LOG_TAG_SERVICE));
            // Generate a snapshot object of the new request and process it according to the controller config
            // this._taskSnapshotController.generateSnapshot(request);
            NodeUtils.logInfo("-----> Your service request has been advertized ");
    }

    /** 
     * Creates a new service request 
     */
    private _createRequest(answers: {
         FeatureOfInterest: string, unitOfMeasurement: string, Threshold: number, Location: string}): ServiceTaskRequest {
        return {
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_HELLO_WORLD_SERVICE_DESCRIPTION,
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
