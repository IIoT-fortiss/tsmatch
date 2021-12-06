/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * Router for HTTP messages for the API connector and communication with MQTT broker
*/

const router = require('express').Router();
const Description = require('../models/description');
const wsServer_parameters = require('../config/observation_parameters');
const MQTTConnection = require('../models/mqtt_client');

var array = []; //Define global array for payload messages
var resp; //Define global response object for HTTP messages
var n = 1; //Define global number of messages to wait for
var timeOutValue = 5000; //Define global wait 5 seconds
var timer; //Define global timer variable
var uuidList = []; //Define global uuid list for requests sent by Connector API

//Creates a new MQTT Client for communication between API and MQTT broker
const connection = new MQTTConnection();

var count = 0; //Define global counter for messages sent to the API

// Receiving messages from the MQTT broker
connection.client.on('message', (topic, message) => {
    //Checking if the MQTT message comes from the 'RESPONSE' topic
    if(topic == 'INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1') {
        let payload = JSON.parse(message.toString('utf8'));
        //Checking if matching was possible
        if(payload.requestId == null) {
            Object.keys(payload.grouping).forEach(requestId => { 
                //Checking if the 'RESPONSE' message is linked to an object from this API
                if(uuidList.indexOf(requestId) !== -1) {
                    payload.uuid = requestId;
                    //Adding redirect parameter to response
                    payload.redirectTo = wsServer_parameters.domain;
                    array.push(payload); //Saving message inside the global array
                    count ++ 
                    if (count == n) {
                        //Checking if there is ONE received message from the broker
                        resp.status(200).send(array);
                        resp = undefined;
                        count = 0;
                        array = [];
                        clearTimeout(timer)  //End timer when message is received and sent
                    }
                }
            })
        } 
        //In case matching is not possible:
        else {
            
            //Checking if the 'RESPONSE' message is linked to an object from this API
            if(uuidList.indexOf(payload.requestId) !== -1) {
                array.push(payload); //Saving message inside the global array
                count ++ 
                if (count == n) {
                    //Checking if there is ONE received message from the broker
                    resp.status(202).send(array);
                    resp = undefined;
                    count = 0;
                    array = [];
                    clearTimeout(timer)  //End timer when message is received and sent
                }
            }
        } 
    }
})

router.post('/request', function (req, res) {
    resp = res;
    const results = req.body;

    // Validating the message received from the external service
    const description = new Description(results);
    let generatedRequest = description.generateRequestObject();
    let object = generatedRequest.request;
    let errorExists = (generatedRequest.errorCounter != 0);
    let errorMessage = generatedRequest.errorMessage;

    // Checking if the message is valid and sending the appropriate response
    if(errorExists) {
        resp.status(400).send(errorMessage);
    }
    else {
        // Saving all uuid from messages going out of the API
        uuidList.push(object.uuid);

        // Publishing the validated message to the broker
        let MQTTClient = new MQTTConnection();
        MQTTClient.request(object);

        //Waiting for a response from the Broker
        timer = setTimeout(function(){
            // Checking if there is a response and sending it to the client service
            if (resp) {
                resp.status(200).send(array);
                resp = undefined;
                count = 0;
                array = []
            }
        }, timeOutValue);  //Ending timer once 5 seconds passed
    }
})

// Deleting an specific message from the database according to its uuid
router.delete('/request/:uuid', (req, res) => {
    const results = req.params.uuid;
    let newId = {'requestId': results};

    let MQTTClient = new MQTTConnection();
    MQTTClient.delete(newId);

    const index = uuidList.indexOf(req.params.uuid);
    if (index > -1) {
        uuidList.splice(index, 1);
    }

    res.status(200).send('Request with ID: '+ JSON.stringify(results)+ ' was deleted')
})

// Deleting all messages sent by this API from the database
router.delete('/allrequests', (req, res) => {
    let MQTTClient = new MQTTConnection();

    for(i=0; i<uuidList.length;i++) {
        let newId = {'requestId': uuidList[i]};
        MQTTClient.delete(newId);
    }

    uuidList = [];

    res.status(200).send(
        JSON.stringify('All requests from API connector were deleted')
    )
})

module.exports = router