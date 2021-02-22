export default class AspectService {
    /**
     * Find a response object from the given list by it's id
     * @param responseId
     * @param responseList
     * @returns {null}
     */
    static findResponseById(responseId, responseList) {
        let searchedResponse = null;
        responseList.forEach((response) => {
            if (response.parentObject === responseId) {
                searchedResponse = response;
            }
        })

        return searchedResponse;
    }

    /**
     *Find a request from the given request list by it's id
     * @param requestId
     * @param requestList
     * @returns {null}
     */
    static findRequestById(requestId, requestList) {
        let searchedRequest = null;
        requestList.forEach((request) => {
            if (request.uuid === requestId) {
                searchedRequest = request;
            }
        })

        return searchedRequest;
    }
}
