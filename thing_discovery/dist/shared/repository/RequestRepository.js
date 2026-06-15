"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RequestRepository = void 0;
var RequestRepository = (function () {
    function RequestRepository() {
    }
    RequestRepository.insertRequest = function (dbContext, request) {
        request["responseSent"] = false;
        request["isProcessed"] = false;
        return dbContext.callExtension("runQuery", "create (r:Request)\n            set r=$request", {
            request: request
        });
    };
    RequestRepository.deleteRequest = function (dbContext, requestId) {
        return dbContext.callExtension("runQuery", "match (t)-[rel]-(r:Request {objectId: $objectId})\n            delete rel,r", {
            objectId: requestId
        });
    };
    RequestRepository.getAllRequests = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Request) return (r)");
    };
    return RequestRepository;
}());
exports.RequestRepository = RequestRepository;

//# sourceMappingURL=RequestRepository.js.map
