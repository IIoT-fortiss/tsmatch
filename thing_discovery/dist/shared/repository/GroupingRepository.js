"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupingRepository = void 0;
var GroupingRepository = (function () {
    function GroupingRepository() {
    }
    GroupingRepository.getNonProcessedGroupings = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Request {isProcessed: false})<-[rel:USED_BY]-(s:Sensor) return r,s,rel");
    };
    GroupingRepository.getAllGroupings = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Request)<-[rel:USED_BY]-(s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]->\n            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address");
    };
    GroupingRepository.getNotSentSuccessfulGroupings = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Request {responseSent: false, isProcessed: true})<-[rel:USED_BY]-(s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]\n            ->(room:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,room,f,b");
    };
    GroupingRepository.getNotSentUnsuccessfulGroupings = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Request {responseSent: false, isProcessed: true})\n            where not (r)<-[:USED_BY]-(:Sensor)\n            return r");
    };
    GroupingRepository.markGroupingAsResponseSent = function (dbContext, requestObjectId) {
        return dbContext.callExtension("runQuery", "match (r:Request {objectId: $requestObjectId})\n            set r.responseSent=true", {
            requestObjectId: requestObjectId
        });
    };
    return GroupingRepository;
}());
exports.GroupingRepository = GroupingRepository;

//# sourceMappingURL=GroupingRepository.js.map
