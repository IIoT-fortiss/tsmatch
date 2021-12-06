/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * WebSocket to send observations coming from the broker to external services
*/

const ws_parameters = require('../config/observation_parameters');
const ws = require("ws");

//Creates WebSocket server function to be exported to the main index file
module.exports = async (server) => {
    //Mapping for clients
    const clients = new Map();

    //Define global array for payload messages received from the MQTT broker
    var array = [];

    //Creates WebSocket server
    const websocketServer = new ws.Server({
        noServer: true,  //Doesn't attack WS server to an HTTP server
        path: ws_parameters.path,
    });
    
    //Emits connection when client service upgrades from http to WebSocket
    server.on("upgrade", (request, socket, head) => {
        websocketServer.handleUpgrade(request, socket, head, (websocket) => {
            websocketServer.emit("connection", websocket, request);
        });
    });

    //Initiates an MQTT client for communication between WebSocket and MQTT broker
    const MQTTConnection = require('../models/mqtt_client'),
    connection = new MQTTConnection();

    websocketServer.on('connection', (wsClient, req) => {
        //send feedback to the incoming connection
        const responseHeaders = [ 'HTTP/1.1 101 Web Socket Protocol Handshake', 'Upgrade: WebSocket', 'Connection: Upgrade' ];
        wsClient.send(responseHeaders.join('\r\n') + '\r\n\r\n');

        // Receiving messages from the MQTT broker
        connection.client.on('message', (topic, message) => {
            //Checking if the MQTT message comes from the 'OBSERVATION' topic
            if(topic == 'INNOVINT/OBSERVATION/NDATA/TSMATCH_INNOVINT_1') {
                let payload = JSON.parse(message.toString('utf8'));
                //Saving message inside an array
                payload.uuid = payload.responseId;
                array.push(payload);
                //Send message receive from 'OBSERVATION' topic
                wsClient.send(JSON.stringify(array));
                //Deleting message from the array
                array = [];
            }
        });

        //Get path parameters, including uuid for the client connection
        const path = req.url;
        const uuid = path.split('=')[1];
        const metadata = { uuid };
        //Maps the client to its uuid
        clients.set(wsClient, metadata)
    });

    websocketServer.on("close", () => {
        //Deletes client from the Map once the connection is closed
        clients.delete(websocketServer);
    });

    return websocketServer;
};

