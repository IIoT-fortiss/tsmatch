/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * Client Class to connect to, send and receive messages from the MQTT broker
*/

const mqtt = require('mqtt');
const connection = require('../config/mqtt_parameters');

//Defining connection parameters that are not secret
const ConnectionParameters = {
    username: connection['username'],
    password: connection['password'],
    reconnect: false,
    cleanSession: true,
    mqttVersion: 3,
    keepAliveInterval: 60,
    timeout: 60
};

//Class that handles MQTT Client communication
class MQTTClient {
    static uuidList = [];  
    static client;
    
    //Define topics that will be used by the Client
    constructor() {
        this.topic_request = 'INNOVINT/HAMBURG_FACTORY1/REQUEST';
        this.topic_delete = 'INNOVINT/HAMBURG_FACTORY1/DELETE_REQUEST';
        this.topic_response = 'INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1';
        this.topic_observation = 'INNOVINT/OBSERVATION/NDATA/TSMATCH_INNOVINT_1';
        this.QoS = 2;
        this.retain = false;

        this.connect()
    }

    //Method to connect clients to the MQTT broker and subscribe to necesseary topics
    connect() {
        let that = this;
        this.client = mqtt.connect(connection['domain'], ConnectionParameters);
        
        this.client.on('connect', function() {
            that.client.subscribe(that.topic_response)
            that.client.subscribe(that.topic_delete)
            that.client.subscribe(that.topic_observation)
        })

        this.client.on('error', function(err) {
            console.log('connection failed: ', err);

            that.connectionTimer = setTimeout(() => {
                that.connect();
            }, 5000)
        })
        
        console.log('Connected')
    }

    //Method to send requests to the MQTT broker
    async request(body) {
        this.body = body;
        this.stringBody = JSON.stringify(this.body);

        this.client.publish(this.topic_request, this.stringBody);
    }

    //Method to send delete requests to the MQTT broker
    delete(body) {
        this.body = body;
        this.stringBody = JSON.stringify(this.body);

        this.client.publish(this.topic_delete, this.stringBody);
    }
}

module.exports = MQTTClient;




