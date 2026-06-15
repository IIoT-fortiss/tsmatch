import { ThingSensorObservationObserverController } from "@coaty/core/sensor-things";
export declare class SensorController extends ThingSensorObservationObserverController {
    private _dbCtx;
    private sensorQueue;
    private isWorking;
    onInit(): void;
    onCommunicationManagerStarting(): void;
    observeSensors(): void;
    _GetAllSensors(message: any): void;
}
