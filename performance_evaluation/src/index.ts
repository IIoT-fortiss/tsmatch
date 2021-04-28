import MQTTClient from "./mqtt_client";
import * as Constants from "./constants";
import * as FileUtil from "./file_util";
import {v4 as uuidv4} from 'uuid';
import Postgres from "./postgres";

// create an mqtt client
let mqttClient = new MQTTClient();
mqttClient.subscribe(Constants.RESPONSE_TOPIC);

// create a db client
let dbClient = new Postgres();

// read test scenarios
let scenarioList = FileUtil.getTestScenarios();
let requestList = [];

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
    request['timestamp'] = Date.now();
    requestList.push(request);
}

// publish requests
let delay = 0;
let groupIndex = 0;
for (let scenario of scenarioList) {
    setTimeout(() => {
        sendServiceRequest(scenario)
    }, delay);
    groupIndex++;
    if (groupIndex == 5) {
        delay += 15;
        // delay += Math.random() * 25000 + 25000;
        groupIndex = 0;
    }
}

let findGrouping = (objectId, groupingList) => {
    for (let grouping of groupingList) {
        if (grouping.requestId == objectId) {
            return grouping;
        }
    }
}

let findResponse = (objectId, responseList) => {
    for (let response of responseList) {
        if (response.name === "groupingNotPossible") {
            if (response.parentObject.objectId == objectId) {
                return response;
            }
        } else {
            if (response.parentObject == objectId) {
                return response;
            }
        }
    }
}

let findRequestSubmissionTime = (objectId) => {
    for (let request of requestList) {
        if (request.uuid == objectId) {
            return request.timestamp;
        }
    }
}

async function main() {
    let responseList = mqttClient.getResponseList();
    let dbGroupingList = await dbClient.getGroupings();
    let dbRequestList = await dbClient.getRequests();

    if (responseList.length != 100 || dbGroupingList.length != 100) {
        console.log("Grouping is not finished yet. Re-scheduling...");
        console.log(responseList.length, " - ", requestList.length);
        setTimeout(main, 25000);
        return;
    }

    let records = [];
    for (let request of dbRequestList) {
        let grouping = findGrouping(request.requestId, dbGroupingList);
        let response = findResponse(request.requestId, responseList);
        let requestSubmissionTime = findRequestSubmissionTime(request.requestId);

        records.push({
            areaOfInterest: request.areaOfInterest,
            featureOfInterest: request.featureOfInterest,
            requestTimestamp: request.timestamp,
            groupingResult: grouping.grouping,
            groupingTimestamp: grouping.timestamp,
            processingTime: grouping.timestamp - request.timestamp,
            requestSubmissionTime: requestSubmissionTime,
            responseArrivalTime: response.arrivalTime,
            roundTripTime: response.arrivalTime - requestSubmissionTime
        });
    }

    FileUtil.writeIntoCSV(records, [
        {id: "areaOfInterest", title: "Area of Interest"},
        {id: "featureOfInterest", title: "Feature of Interest"},
        {id: "requestTimestamp", title: "Timestamp of request arrival in TSMatch Engine (ms)"},
        {id: "groupingResult", title: "Grouping Results"},
        {id: "groupingTimestamp", title: "Grouping end time in TSMatch Engine (ms)"},
        {id: "processingTime", title: "Request Processing Time (ms)"},
        {id: "requestSubmissionTime", title: "Request Submission Time (ms)"},
        {id: "responseArrivalTime", title: "Response Arrival Time (ms)"},
        {id: "roundTripTime", title: "Round Trip Time (ms)"}
    ], "./results.csv")

    for (let request of requestList) {
        mqttClient.publish(Constants.REQUEST_DELETION_TOPIC, JSON.stringify({
            "requestId": request.uuid
        }))
    }
}

setTimeout(main, 1000);
