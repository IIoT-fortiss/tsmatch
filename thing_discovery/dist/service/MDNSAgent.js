"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MDNSAgent = void 0;
var mqtt = require("mqtt");
var neo4j = require("neo4j-driver");
var Bonjour = require("bonjour-service");
var TD_TOPIC = "tsdiscovery/td/+";
var MDNSAgent = (function () {
    function MDNSAgent() {
        var brokerUrl = process.env.BROKER_URL;
        this.mqttClient = mqtt.connect(brokerUrl, {
            username: process.env.BROKER_USERNAME,
            password: process.env.BROKER_PASSWORD,
            clientId: "tsdiscovery-mdns-" + Date.now(),
            clean: true,
        });
        this.neo4jDriver = neo4j.driver("bolt://" + process.env.NEO4J_HOST + ":" + process.env.NEO4J_PORT, neo4j.auth.basic(process.env.NEO4J_USERNAME, process.env.NEO4J_PASSWORD), { encrypted: false });
        this.bonjour = new Bonjour.Bonjour();
    }
    MDNSAgent.prototype.start = function () {
        this._advertiseMDNS();
        this._startMQTT();
        console.log("[MDNSAgent] Started — advertising via mDNS, waiting for WoT TDs on tsdiscovery/td/+");
    };
    MDNSAgent.prototype.stop = function () {
        var _this = this;
        this.bonjour.unpublishAll(function () { return _this.bonjour.destroy(); });
        this.mqttClient.end();
        this.neo4jDriver.close();
        console.log("[MDNSAgent] Stopped");
    };
    MDNSAgent.prototype._advertiseMDNS = function () {
        var portMatch = (process.env.BROKER_URL || "").match(/:(\d+)\s*$/);
        var brokerPort = portMatch ? parseInt(portMatch[1], 10) : 1883;
        this.bonjour.publish({ name: "TSMatch MQTT Broker", type: "mqtt", protocol: "tcp", port: brokerPort });
        this.bonjour.publish({ name: "TSMatch Thing Discovery", type: "tsdiscovery", protocol: "tcp", port: 5000 });
        console.log("[MDNSAgent] Advertising _mqtt._tcp (port " + brokerPort + ") and _tsdiscovery._tcp via mDNS");
    };
    MDNSAgent.prototype._startMQTT = function () {
        var _this = this;
        this.mqttClient.on("connect", function () {
            console.log("[MDNSAgent] Connected to MQTT broker");
            _this.mqttClient.subscribe(TD_TOPIC, { qos: 1 }, function (err) {
                if (err) {
                    console.error("[MDNSAgent] Subscription to tsdiscovery/td/+ failed:", err);
                }
                else {
                    console.log("[MDNSAgent] Subscribed to tsdiscovery/td/+");
                }
            });
        });
        this.mqttClient.on("message", function (_topic, payload) {
            var td;
            try {
                td = JSON.parse(payload.toString("utf8"));
            }
            catch (err) {
                console.error("[MDNSAgent] Could not parse incoming TD:", err);
                return;
            }
            console.log("[MDNSAgent] Received TD for " + td.id);
            _this._processTD(td).catch(function (err) {
                return console.error("[MDNSAgent] Error processing TD " + td.id + ":", err);
            });
        });
        this.mqttClient.on("error", function (err) {
            console.error("[MDNSAgent] MQTT error:", err.message);
        });
        this.mqttClient.on("close", function () {
            console.warn("[MDNSAgent] MQTT connection closed");
        });
    };
    MDNSAgent.prototype._processTD = function (td) {
        return __awaiter(this, void 0, void 0, function () {
            var thingId, thingName, thingDesc, session, properties, _i, _a, _b, propKey, propDef, sensorId, sensorName, unit, sensorDesc;
            return __generator(this, function (_c) {
                switch (_c.label) {
                    case 0:
                        thingId = td.id;
                        thingName = td.title || thingId;
                        thingDesc = td.description || "";
                        session = this.neo4jDriver.session({
                            database: process.env.NEO4J_DATABASE || "neo4j",
                            defaultAccessMode: neo4j.session.WRITE,
                        });
                        _c.label = 1;
                    case 1:
                        _c.trys.push([1, , 7, 9]);
                        return [4, session.run("MERGE (t:Thing {objectId: $objectId})\n                 SET t.name          = $name,\n                     t.description   = $description,\n                     t.source        = $objectId,\n                     t.discoveryMode = 'mdns'\n                 RETURN t", { objectId: thingId, name: thingName, description: thingDesc })];
                    case 2:
                        _c.sent();
                        properties = td.properties || {};
                        _i = 0, _a = Object.entries(properties);
                        _c.label = 3;
                    case 3:
                        if (!(_i < _a.length)) return [3, 6];
                        _b = _a[_i], propKey = _b[0], propDef = _b[1];
                        sensorId = thingId + ":" + propKey;
                        sensorName = propDef.title || propKey + " Sensor";
                        unit = propDef.unit || "";
                        sensorDesc = propDef.description || "";
                        return [4, session.run("MERGE (s:Sensor {objectId: $sensorId})\n                     SET s.name                  = $name,\n                         s.parentObjectId         = $thingId,\n                         s.thing_objectId         = $thingId,\n                         s.unitOfMeasurement_name = $unit,\n                         s.description            = $desc,\n                         s.discoveryMode          = 'mdns'\n                     WITH s\n                     MATCH (t:Thing {objectId: $thingId})\n                     MERGE (t)-[:ATTACHED_TO]->(s)\n                     RETURN s", { sensorId: sensorId, thingId: thingId, name: sensorName, unit: unit, desc: sensorDesc })];
                    case 4:
                        _c.sent();
                        this._publishDiscovery(thingId, thingName, sensorId, sensorName, unit, sensorDesc);
                        console.log("[MDNSAgent] Stored " + sensorId + " in Neo4j");
                        _c.label = 5;
                    case 5:
                        _i++;
                        return [3, 3];
                    case 6: return [3, 9];
                    case 7: return [4, session.close()];
                    case 8:
                        _c.sent();
                        return [7];
                    case 9: return [2];
                }
            });
        });
    };
    MDNSAgent.prototype._publishDiscovery = function (thingId, thingName, sensorId, sensorName, unit, desc) {
        var parts = thingId.split(":");
        var site = parts[3] || "unknown";
        var nodeId = parts[4] || thingId;
        var payload = {
            sensor: {
                name: sensorName,
                objectId: sensorId,
                thing_objectId: thingId,
                thing_name: thingName,
                source: thingId,
                unitOfMeasurement_name: unit,
                description: desc,
                parentObjectId: thingId,
            },
            location: {
                building: { name: "FIT IoT-LAB", address: site + ", FR" },
                floor: "testbed",
                room: nodeId,
            },
        };
        var topic = process.env.TOPIC_DISCOVERY || "fortiss-org.TSMATCH.NDATA.DISCOVERY";
        this.mqttClient.publish(topic, JSON.stringify(payload), { retain: false, qos: 1 });
    };
    return MDNSAgent;
}());
exports.MDNSAgent = MDNSAgent;

//# sourceMappingURL=MDNSAgent.js.map
