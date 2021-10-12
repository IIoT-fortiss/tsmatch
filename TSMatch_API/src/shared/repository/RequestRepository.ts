import {DbContext} from "@coaty/core/db";

export class RequestRepository {
    static insertRequest(dbContext: DbContext, request: {}) {
        request["responseSent"] = false;
        request["isProcessed"] = false;
        return dbContext.callExtension("runQuery",
            `with apoc.convert.fromJsonMap($request) as requestObject
            create (r:Request)
            set r=requestObject`, {
                request: JSON.stringify(request)
            }
        );
    }

    static deleteRequest(dbContext: DbContext, requestId) {
        return dbContext.callExtension("runQuery",
            `match (t:Taxonomy)<-[rel1]-(r:Request {objectId: $objectId})<-[rel2]-(s:Sensor)
            match (r2:Request {objectId: $objectId})
            delete rel1,rel2,r,r2`, {
                objectId: requestId
            });
    }

    static getAllRequests(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request) return (r)`);
    }
}
