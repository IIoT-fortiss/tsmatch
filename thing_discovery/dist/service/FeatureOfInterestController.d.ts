import { CoatyObject, ObjectCacheController, Uuid } from "@coaty/core";
import { FeatureOfInterest } from "@coaty/core/sensor-things";
import { Observable } from "rxjs";
export declare class FeatureOfInterestController extends ObjectCacheController<CoatyObject> {
    private _dbCtx;
    onInit(): void;
    resolveSensorThingsObject(objectId: Uuid): Observable<FeatureOfInterest>;
    onCommunicationManagerStarting(): void;
    private _observeAdvertiseSensor;
    private _discoverFeatureOfInterest;
}
