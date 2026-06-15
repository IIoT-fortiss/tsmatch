export declare class MDNSAgent {
    private mqttClient;
    private neo4jDriver;
    private bonjour;
    constructor();
    start(): void;
    stop(): void;
    private _advertiseMDNS;
    private _startMQTT;
    private _processTD;
    private _publishDiscovery;
}
