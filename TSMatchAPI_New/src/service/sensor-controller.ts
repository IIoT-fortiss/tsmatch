import {ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Subject } from "rxjs";


export class SensorController extends ThingSensorObservationObserverController {
    private _sensorsSubscription = new Subject();

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Observe sensors
        this.observeSensors();
    }

    get sensorDiscoveryObservable() {
        return this._sensorsSubscription.asObservable();
    }

    observeSensors() {
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            changeInfo.added.forEach(sensor => this._sensorsSubscription.next(sensor));
            // tslint:disable-next-line: max-line-length
            // changeInfo.added.forEach(sensor => this.communicationManager.publishRaw("INNOVINT/DISCOVERY/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(sensor)));
        });
    }
}
