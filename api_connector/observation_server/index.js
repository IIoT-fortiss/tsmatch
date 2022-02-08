/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * WebSocket to send observations coming from the broker to external services
 */

const ws_parameters = require('../config/observation_parameters');
const ws = require("ws");

//Mapping for clients
const clients = new Map();

let webSocketClient;

//Creates WebSocket server function to be exported to the main index file
async function createServer(server) {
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

    websocketServer.on('connection', (wsClient, req) => {
        webSocketClient = wsClient;
        //send feedback to the incoming connection
        const responseHeaders = ['HTTP/1.1 101 Web Socket Protocol Handshake', 'Upgrade: WebSocket', 'Connection: Upgrade'];
        wsClient.send(responseHeaders.join('\r\n') + '\r\n\r\n');

        //Get path parameters, including uuid for the client connection
        const path = req.url;
        const uuid = path.split('=')[1];
        const metadata = {uuid};
        //Maps the client to its uuid
        clients.set(wsClient, metadata)
    });

    websocketServer.on("close", () => {
        //Deletes client from the Map once the connection is closed
        clients.delete(websocketServer);
    });

    return websocketServer;
}

function receiveObservations(obs) {
    let array = [];
    let payload = JSON.parse(obs.toString('utf8'));
    //Saving message inside an array
    payload.uuid = payload.responseId;
    array.push(payload);
    //Send message receive from 'OBSERVATION' topic
    if (webSocketClient) {
        webSocketClient.send(JSON.stringify(array));
    }
}

exports.receiveObservations = receiveObservations;
exports.createServer = createServer;
