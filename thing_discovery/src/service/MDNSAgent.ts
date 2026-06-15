/**
 * Copyright (C) 2026 fortiss GmbH
 * @author Rute C. Sofia – sofia@fortiss.org
 * @version 1.0
 *
 * MDNSAgent — Thing Discovery for DISCOVERY_MODE=mdns.
 *
 * Runs instead of the Coaty agent when DISCOVERY_MODE=mdns.
 * Responsibilities:
 *   1. Advertise the MQTT broker as _mqtt._tcp via mDNS/DNS-SD so IoT Things
 *      can discover it without hard-coded addresses.
 *   2. Advertise this service as _tsdiscovery._tcp (for reference).
 *   3. Subscribe to tsdiscovery/td/+ for retained W3C WoT Thing Descriptions.
 *   4. Parse each incoming TD and upsert Thing + Sensor nodes in Neo4j.
 *   5. Publish a Coaty-compatible DISCOVERY message on TOPIC_DISCOVERY so the
 *      semantic matchmaking engine processes the sensor without modification.
 */

import * as mqtt from "mqtt";
import * as neo4j from "neo4j-driver";

// bonjour-service has no bundled @types; use require so tsc does not complain.
/* tslint:disable:no-var-requires variable-name */
const Bonjour = require("bonjour-service");
/* tslint:enable:no-var-requires */

const TD_TOPIC = "tsdiscovery/td/+";

interface WoTProperty {
    title?: string;
    description?: string;
    unit?: string;
    "@type"?: string;
}

interface WoTTD {
    id: string;
    title?: string;
    description?: string;
    properties?: { [key: string]: WoTProperty };
}

export class MDNSAgent {
    private mqttClient: mqtt.MqttClient;
    private neo4jDriver: neo4j.Driver;
    private bonjour: any;

    constructor() {
        const brokerUrl = process.env.BROKER_URL!;
        this.mqttClient = mqtt.connect(brokerUrl, {
            username: process.env.BROKER_USERNAME,
            password: process.env.BROKER_PASSWORD,
            clientId: `tsdiscovery-mdns-${Date.now()}`,
            clean: true,
        });

        this.neo4jDriver = neo4j.driver(
            `bolt://${process.env.NEO4J_HOST}:${process.env.NEO4J_PORT}`,
            neo4j.auth.basic(
                process.env.NEO4J_USERNAME!,
                process.env.NEO4J_PASSWORD!,
            ),
            { encrypted: false },
        );

        this.bonjour = new Bonjour.Bonjour();
    }

    public start(): void {
        this._advertiseMDNS();
        this._startMQTT();
        console.log("[MDNSAgent] Started — advertising via mDNS, waiting for WoT TDs on tsdiscovery/td/+");
    }

    public stop(): void {
        this.bonjour.unpublishAll(() => this.bonjour.destroy());
        this.mqttClient.end();
        this.neo4jDriver.close();
        console.log("[MDNSAgent] Stopped");
    }

    // ── mDNS advertisement ────────────────────────────────────────────────────

    private _advertiseMDNS(): void {
        const portMatch = (process.env.BROKER_URL || "").match(/:(\d+)\s*$/);
        const brokerPort = portMatch ? parseInt(portMatch[1], 10) : 1883;

        this.bonjour.publish({ name: "TSMatch MQTT Broker",    type: "mqtt",        protocol: "tcp", port: brokerPort });
        this.bonjour.publish({ name: "TSMatch Thing Discovery", type: "tsdiscovery", protocol: "tcp", port: 5000 });

        console.log(`[MDNSAgent] Advertising _mqtt._tcp (port ${brokerPort}) and _tsdiscovery._tcp via mDNS`);
    }

    // ── MQTT subscription ─────────────────────────────────────────────────────

    private _startMQTT(): void {
        this.mqttClient.on("connect", () => {
            console.log("[MDNSAgent] Connected to MQTT broker");
            this.mqttClient.subscribe(TD_TOPIC, { qos: 1 }, (err) => {
                if (err) {
                    console.error("[MDNSAgent] Subscription to tsdiscovery/td/+ failed:", err);
                } else {
                    console.log("[MDNSAgent] Subscribed to tsdiscovery/td/+");
                }
            });
        });

        this.mqttClient.on("message", (_topic: string, payload: Buffer) => {
            let td: WoTTD;
            try {
                td = JSON.parse(payload.toString("utf8")) as WoTTD;
            } catch (err) {
                console.error("[MDNSAgent] Could not parse incoming TD:", err);
                return;
            }
            console.log(`[MDNSAgent] Received TD for ${td.id}`);
            this._processTD(td).catch((err) =>
                console.error(`[MDNSAgent] Error processing TD ${td.id}:`, err),
            );
        });

        this.mqttClient.on("error", (err: Error) => {
            console.error("[MDNSAgent] MQTT error:", err.message);
        });

        this.mqttClient.on("close", () => {
            console.warn("[MDNSAgent] MQTT connection closed");
        });
    }

    // ── WoT TD → Neo4j ───────────────────────────────────────────────────────

    private async _processTD(td: WoTTD): Promise<void> {
        const thingId   = td.id;
        const thingName = td.title || thingId;
        const thingDesc = td.description || "";

        const session = this.neo4jDriver.session({
            database: process.env.NEO4J_DATABASE || "neo4j",
            defaultAccessMode: neo4j.session.WRITE,
        });

        try {
            // Upsert the Thing node
            await session.run(
                `MERGE (t:Thing {objectId: $objectId})
                 SET t.name          = $name,
                     t.description   = $description,
                     t.source        = $objectId,
                     t.discoveryMode = 'mdns'
                 RETURN t`,
                { objectId: thingId, name: thingName, description: thingDesc },
            );

            const properties = td.properties || {};
            for (const [propKey, propDef] of Object.entries(properties)) {
                const sensorId   = `${thingId}:${propKey}`;
                const sensorName = propDef.title || `${propKey} Sensor`;
                const unit       = propDef.unit  || "";
                const sensorDesc = propDef.description || "";

                // Upsert Sensor node and ATTACHED_TO edge
                await session.run(
                    `MERGE (s:Sensor {objectId: $sensorId})
                     SET s.name                  = $name,
                         s.parentObjectId         = $thingId,
                         s.thing_objectId         = $thingId,
                         s.unitOfMeasurement_name = $unit,
                         s.description            = $desc,
                         s.discoveryMode          = 'mdns'
                     WITH s
                     MATCH (t:Thing {objectId: $thingId})
                     MERGE (t)-[:ATTACHED_TO]->(s)
                     RETURN s`,
                    { sensorId, thingId, name: sensorName, unit, desc: sensorDesc },
                );

                // Publish DISCOVERY so the semantic matchmaking engine can process the sensor
                this._publishDiscovery(thingId, thingName, sensorId, sensorName, unit, sensorDesc);
                console.log(`[MDNSAgent] Stored ${sensorId} in Neo4j`);
            }
        } finally {
            await session.close();
        }
    }

    // ── DISCOVERY publisher ───────────────────────────────────────────────────

    private _publishDiscovery(
        thingId: string,
        thingName: string,
        sensorId: string,
        sensorName: string,
        unit: string,
        desc: string,
    ): void {
        // Derive location from URN: urn:fitiot:<site>:<node>:<feature>
        const parts  = thingId.split(":");
        const site   = parts[3] || "unknown";
        const nodeId = parts[4] || thingId;

        const payload = {
            sensor: {
                name:                 sensorName,
                objectId:             sensorId,
                thing_objectId:       thingId,
                thing_name:           thingName,
                source:               thingId,
                unitOfMeasurement_name: unit,
                description:          desc,
                parentObjectId:       thingId,
            },
            location: {
                building: { name: "FIT IoT-LAB", address: `${site}, FR` },
                floor:    "testbed",
                room:     nodeId,
            },
        };

        const topic = process.env.TOPIC_DISCOVERY || "fortiss-org.TSMATCH.NDATA.DISCOVERY";
        this.mqttClient.publish(topic, JSON.stringify(payload), { retain: false, qos: 1 });
    }
}
