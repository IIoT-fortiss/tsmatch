/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Jorge de Lima Tostes – "tostes@fortiss.org"
 * @version 1.0
 * Main index file for the Connector API, runs the API app and the WebSocket server
 */

const wsServer_parameters = require('./config/observation_parameters');
const api_connector_parameters = require('./config/API_connector_parameters');
const express = require('express');
const api_app = express(); //Create API app
const ws_app = express(); //Create WebSocket app
const observation_server = require('./observation_server');

api_app.use(express.json())
api_app.use(express.urlencoded({extended: true}))

const router = require('./routes')
api_app.use(api_connector_parameters.path, router) //Using routes folder

//Defining API parameters
api_app.listen(api_connector_parameters.port, () => {
    console.log('API working on port ' + api_connector_parameters.port);
})

//Defining WebSocket Server parameters
const server = ws_app.listen(wsServer_parameters.port, () => {
    console.log(`Server running at http://localhost:${wsServer_parameters.port}`);
    if (process.send) {
        process.send(`Server running at http://localhost:${wsServer_parameters.port}\n\n`);
    }
});

//Running WebSocket Observation Server
observation_server.createServer(server);
