/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Describes service request parameters
 */

export default interface ServiceRequestInterface {
    featureOfInterest: String;
    unitOfMeasurement: String;
    creatorId: String;
    location: String;
    uuid: String;
    domain: String;
    domainDetail: String;
    monitoringAspect: String;
    monitoringAspectDetail: String;
}
