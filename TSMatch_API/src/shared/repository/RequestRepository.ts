import {DbContext} from "@coaty/core/db";

export class RequestRepository {
    static insertRequest(dbContext: DbContext, request: {}) {
        return dbContext.callExtension("runQuery",
            `with apoc.convert.fromJsonMap($request) as requestObject
            create (r:Request)
            set r=requestObject`, {
                request: JSON.stringify(request)
            }
        );
    }
}
