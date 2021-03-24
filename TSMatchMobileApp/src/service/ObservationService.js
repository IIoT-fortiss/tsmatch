/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
 * Includes observation object related operations
 */

/**
 * This class includes common functions related with observations
 */
export default class ObservationService {
    /**
     * Extract location info from given observation and format it
     * @param observation
     */
    static getLocationTextFromObservation(observation) {
        let locationString = "";
        Object.keys(observation.location).map((key) => {
            locationString += " " + key + ": " + observation.location[key]
        })

        return locationString;
    }
}
