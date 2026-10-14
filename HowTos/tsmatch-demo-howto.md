# TSMatch Demo — How-To Guide

## Overview

This guide walks through the TSMatch demonstrator sequence for a live video demo. The demo showcases end-to-end IoT service matchmaking: from user requirements entry in the Android app, through the TSMatch engine, to real-time data delivery.

---

## Demo Setup

Before starting, ensure the following components are running:

- **IoT sensors** (physical or virtual) are active and advertising
- **Matchmaking server** (TSMatch engine + Neo4j) is running
- **MQTT broker** is reachable on the network
- **Android smartphone** has the TSMatch app installed and connected to Metro (dev) or built as release APK
- **Web interface** for the TSMatch engine is accessible in a browser

---

## Demonstrator Sequence

### Step 1 — Deployment Overview

Present the overall TSMatch architecture to the audience:

- Show the physical or virtual IoT sensors deployed in the environment
- Point out the matchmaking server and its components (TSMatch engine, Neo4j graph database)
- Show the Android app as the user-facing interface

> **Tip:** A simple diagram or slide showing the system topology works well here before switching to live components.

---

### Step 2 — App Interface Walkthrough

Open the TSMatch Android app and briefly explain the main screens:

- **Home** — entry point and broker connection status
- **Discover** — live view of available IoT devices
- **Describe** — where the user enters service requirements
- **Updates** — incoming data updates and threshold alerts

---

### Step 3 — Enter Service Requirements (Match Possible)

Navigate to the **Describe** screen and enter a requirement that can be fulfilled, for example:

| Field | Example Value |
|-------|--------------|
| Use case | Occupancy detection in the room |
| Condition | During working hours: 08:00 – 17:00 |
| Update frequency | Every hour |

Submit the request. The TSMatch engine will process it against available IoT devices and data processing functions.

---

### Step 4 — Successful Match Feedback

When matching is possible, the app displays:

- ✅ **Match successful** notification
- Details of the IoT devices selected for the requirement
- Data preprocessing functions applied
- Summary of how the requirement will be fulfilled

Point out to the audience how the app communicates the result clearly to the end user.

---

### Step 5 — Receiving Data Updates

After a successful match, show the user receiving updates as specified:

- Navigate to the **Updates** screen
- Show incoming data readings arriving at the specified frequency
- Demonstrate threshold alerts or triggers firing based on the defined conditions (e.g. occupancy detected outside working hours)

---

### Step 6 — Thing-to-Service Matching (Engine View)

Switch to the **web interface** to show what happened inside the TSMatch engine:

- Show the optimum set of IoT devices selected for the request
- Show the data processing microservices chosen
- Explain how the selection is based on the service requirement description provided by the user

---

### Step 7 — Failed Match (Requirement Cannot Be Fulfilled)

Back in the app, enter a requirement that cannot be fulfilled — for example, requesting a sensor type that is not available in the deployment.

The app will display:

- ❌ **Match not possible** notification
- Reason why the requirement cannot be fulfilled (e.g. *"The IoT sensor devices necessary for fulfilling this requirement are not available"*)
- Prompt to enter new or modified requirements

This demonstrates the system's ability to provide meaningful feedback rather than silently failing.

---

### Step 8 — TSMatch Engine Intelligence (Web Interface)

Return to the web interface to demonstrate the matching intelligence:

- Show the **input requirements** as interpreted by the engine
- Show the **candidate IoT devices** evaluated
- Show the **selected optimum set** of devices and microservices
- Highlight the reasoning behind the selection

This is the key moment to explain the intelligence of the TSMatch approach to the audience.

---

### Step 9 — Neo4j Graph Database

Open the **Neo4j browser** and demonstrate the underlying knowledge graph:

- Show IoT sensor nodes and their properties (type, location, availability)
- Show how sensor data flows into the graph
- Walk through a matching query live, showing how the engine traverses the graph to find the best match for a given requirement

> **Example Cypher query to show:**
> ```cypher
> MATCH (d:Device)-[:HAS_SENSOR]->(s:Sensor)
> WHERE s.type = 'occupancy'
> RETURN d, s
> ```

This gives the technical audience insight into how the matchmaking works at the data layer.

---

## Troubleshooting During Demo

| Issue | Quick Fix |
|-------|-----------|
| App not connecting to broker | Check MQTT broker is running, verify `socat TCP-LISTEN:9001,fork TCP:localhost:9001` |
| No devices appearing in Discover | Restart the sensor advertisement, check MQTT discovery topic |
| Match always fails | Verify sensors are registered in Neo4j and advertised on MQTT |
| App crashes on start | Ensure Metro is running (`npx react-native start`) and `adb reverse tcp:8081 tcp:8081` is set |

---

## Demo Checklist

- [ ] IoT sensors (physical or virtual) running and advertising
- [ ] MQTT broker running and accessible
- [ ] TSMatch engine and Neo4j running
- [ ] Web interface accessible in browser
- [ ] Android app installed and connected
- [ ] socat tunnel active (if needed)
- [ ] Demo requirements prepared (one fulfillable, one not)
- [ ] Neo4j browser open with example queries ready
