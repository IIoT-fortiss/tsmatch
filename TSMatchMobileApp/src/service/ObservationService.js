import store from "../config/store";

export default class ObservationService {
    /**
     * Extract location info from given observation and format it
     */
    static getLocationTextFromObservation(observation) {
        let locationString = "";
        Object.keys(observation.location).map((key) => {
            locationString += " " + key + ": " + observation.location[key]
        })

        return locationString;
    }

    static storeResponse(payload) {
        let responseList = store.getState().response.responseList;
        for (let i = 0; i < responseList.length; i++) {
            if (responseList[i].parentObject === payload.parentObject) {
                return;
            }
        }

        store.dispatch({type: "ADD_RESPONSE", response: payload})
        console.log("Response arrived:", JSON.stringify(payload));
    }
}
