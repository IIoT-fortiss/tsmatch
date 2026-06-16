/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * DHT22 temperature and humidity sensor — reads via Python subprocess.
 */

import {spawn} from "child_process";

export class DHT22Sensor {
    _temperature: number = 0;
    _humidity: number = 0;

    constructor() {
        this._listenSensorData();
    }

    getTemperature(): number { return this._temperature; }
    getHumidity(): number { return this._humidity; }

    private _listenSensorData() {
        if (process.env.SYNTHETIC === "true") {
            const tick = () => {
                this._temperature = 20 + Math.random() * 6;
                this._humidity = 40 + Math.random() * 20;
            };
            tick();
            setInterval(tick, 5000);
            return;
        }

        const pin = process.env.DHT22_PIN || "4";
        const scriptPath = __dirname + "/../../driver/dht22_sensor.py";

        const start = () => {
            const proc = spawn("python3", [scriptPath, pin]);
            proc.stdout.on("data", (data) => {
                const parts = Buffer.from(data).toString().trim().split(/\s+/);
                if (parts.length >= 2) {
                    const t = parseFloat(parts[0]);
                    const h = parseFloat(parts[1]);
                    // Only store valid non-zero readings; on error the script emits
                    // nothing, so last good values are preserved automatically.
                    if (!isNaN(t) && t !== 0) this._temperature = t;
                    if (!isNaN(h) && h !== 0) this._humidity = h;
                }
            });
            proc.stderr.on("data", (data) => {
                console.error("[DHT22 driver]", Buffer.from(data).toString().trim());
            });
            proc.on("close", (code) => {
                if (code !== 0) {
                    console.error(`[DHT22 driver] exited with code ${code} — restarting in 5s`);
                    setTimeout(start, 5000);
                }
            });
        };

        start();
    }
}
