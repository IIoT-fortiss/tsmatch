![Fortiss](fortiss.png)
==
# TSMatch Connector
TSMatch Connector allows you to easily connect to a given TSMatch instance
and use all the functionalities that it provides. TSMatch uses the MQTT 
protocol to communicate with the outside world. This connector includes
a MQTT client to connect to a TSMatch instance.

## Table of Contents
* [Installation](#installation)
* [Import](#import)
* [Initialization](#initialization)
* [Examples](#examples)
* [APIs](#apis)

<a name="installation"></a>
## Installation
`npm install tsmatch-connector --save`

<a name="import"></a>
## Import
```
import TSMatchConnector from "tsmatch-connector";
```

<a name="initialization"></a>
## Initialization
Initializing a TSMatchConnector requires connection options
to the MQTT broker that TSMatch uses to communicate with 
the outside world. After a connection attempt, the connector
triggers a given callback function with a result object that
specifies if the connection attempt was successful.

```
import TSMatchConnector from "tsmatch-connector";

let connectionInfo = {
    url: "mqtt://localhost:1883",
    options: {
        username: "admin",
        password: "password"
    }
}

let connector = new TSMatchConnector(connectionInfo, ((isConnected: boolean) => {
    if (isConnected) {
        // successfuly connected to the given TSMatch instance
    }
}));
``` 
1. `{connectionOptions}`: MQTT connection options
    1. `url`: URL address of the MQTT broker `required`
    2. `{options}`:
        1. `username`: a username of a given MQTT broker
        2. `password`: password of the user
2. `callback`: A function that is triggered with the
following parameters after a connection attempt to a
given MQTT broker
    1. isConnected: specifies if the connection attempt
    was successful
    
<a name="examples"></a>
## Examples
1. Subscribing to sensor discovery events:
    ```
    ...
    connector.subscribeThingDiscovery(((payload: any) => {
        console.log("A new IoT Thing is discovered: ", payload.toString())
    }));
    ``` 

2. Creating a service request: 
    ```
    ...
    let serviceRequest = {
        featureOfInterest: "temperature",
        unitOfMeasurement: "degree",
        creatorId: "test",
        location: "Per-device",
        uuid: "test uuid",
        domain: "Health",
        domainDetail: "Hospital",
        monitoringAspect: "Places",
        monitoringAspectDetail: "Infrastructure",
    };
    
    let responseReceived = (response: any) => {
        console.log("Response to the service request:", response.toString());
    }
    
    let observationReceived = (observation: any) => {
        console.log("Received an observation:", observation.toString());
    }
    
    connector.serviceRequest(serviceRequest, responseReceived, observationReceived);
    ```

<a name="apis"></a>
## APIs
  * <a href="#discovery"><code>TSMatchConnector.<b>subscribeThingDiscovery()</b></code></a>
  * <a href="#removal"><code>TSMatchConnector.<b>subscribeThingRemoval()</b></code></a>
  * <a href="#unsubDiscovery"><code>TSMatchConnector.<b>unSubscribeThingDiscovery()</b></code></a>
  * <a href="#unsubRemoval"><code>TSMatchConnector.<b>unSubscribeThingRemoval()</b></code></a>
  * <a href="#requestAll"><code>TSMatchConnector.<b>requestAllThings()</b></code></a>
  * <a href="#serviceRequest"><code>TSMatchConnector.<b>serviceRequest()</b></code></a>
  * <a href="#deleteRequest"><code>TSMatchConnector.<b>deleteRequest()</b></code></a>

---

<a name="discovery"></a>
### TSMatchConnector.subscribeThingDiscovery(callback)
Subscribe to thing discovery events. 
1. `callback` will be called with a newly
discovered thing in JSON format, after a new
thing registered in the TSMatch.

<a name="removal"></a>
### TSMatchConnector.subscribeThingRemoval(callback)
Subscribe to thing removal events.
1. `callback` will be called with a newly
removed thing in JSON format, after a new
thing removed in the TSMatch.

<a name="unsubDiscovery"></a>
### TSMatchConnector.unSubscribeThingDiscovery()
Unsubscribe from thing discovery events. After
unsubscribing the given callback in thing
discovery method won't be called in case of
thing discovery.

<a name="unsubRemoval"></a>
### TSMatchConnector.unSubscribeThingRemoval()
Unsubscribe from thing removal events. After
unsubscribing the given callback won't be called
in case of thing removal.

<a name="requestAll"></a>
### TSMatchConnector.requestAllThings(callback)
Request all available things that are registered
in the TSMatch
1. `callback` will be called for each of the 
thing that are registered in the TSMatch.

<a name="serviceRequest"></a>
### TSMatchConnector.serviceRequest(requestDescription, responseCallback, observationCallback)
Send a service request to the TSMatch
1. `requestDescription` service request description 
in JSOn format, must be in [ServiceRequestInterface](src/interface/ServiceRequestInterface.ts) format
2. `responseCallback` will be triggered with the response to the service request in JSON format
3. `observationCallback` will be continuously triggered with the thing observations in JSON format

<a name="deleteRequest"></a>
### TSMatchConnector.deleteRequest(deleteRequest)
Delete a service request
1. `deleteRequest` distinctive attributes of 
a service description, must be in [RequestDeletionInterface](src/interface/RequestDeletionInterface.ts) format
