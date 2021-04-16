import MQTTClient from "./mqtt_client";
import * as Constants from "./constants";
import * as FileUtil from "./file_util";
import {v4 as uuidv4} from 'uuid';
import Postgres from "./postgres";

// create an mqtt client
let mqttClient = new MQTTClient();

// create a db client
let dbClient = new Postgres();

// read test scenarios
let scenarioList = FileUtil.getTestScenarios();

// create a service request from given scenario and publish it
let sendServiceRequest = (scenario) => {
    let request = {
        featureOfInterest: scenario.featureOfInterest,
        unitOfMeasurement: "unit",
        threshold: scenario.threshold,
        creatorId: "TEST_SOFTWARE",
        location: scenario.areaOfInterest,
        uuid: uuidv4()
    }

    mqttClient.publish(Constants.REQUEST_CREATION_TOPIC, JSON.stringify(request));
}

// publish requests
let timeRange = 10;
for (let scenario of scenarioList) {
    setTimeout(() => {
        sendServiceRequest(scenario)
    }, timeRange);
    timeRange += Math.floor(Math.random() * (1991)) + 10;
}

async function main() {
    let requestList = [];
    let groupingList = [];

    requestList = await dbClient.getRequests();
    groupingList = await dbClient.getGroupings();

    console.log(requestList.length, " -- ", groupingList.length);
    let records = [];
    for (let request of requestList) {
        for (let grouping of groupingList) {
            if (request.requestId == grouping.requestId) {
                records.push({
                    areaOfInterest: request.areaOfInterest,
                    featureOfInterest: request.featureOfInterest,
                    requestTimestamp: request.timestamp,
                    groupingResult: grouping.grouping,
                    groupingTimestamp: grouping.timestamp,
                    timeDifference: grouping.timestamp - request.timestamp
                });
                break;
            }
        }
    }

    FileUtil.writeIntoCSV(records, [
        {id: "areaOfInterest", title: "Area of Interest"},
        {id: "featureOfInterest", title: "Feature of Interest"},
        {id: "requestTimestamp", title: "Timestamp of request"},
        {id: "groupingResult", title: "Grouping Results"},
        {id: "groupingTimestamp", title: "Timestamp of Results"},
        {id: "timeDifference", title: "Request Processing Time (ms)"}
    ], "./results.csv")

    for (let request of requestList) {
        mqttClient.publish(Constants.REQUEST_DELETION_TOPIC, JSON.stringify({
            "requestId": request.requestId
        }))
    }
}

setTimeout(main, timeRange + 10000);
