import {Client} from 'pg';
import * as Constants from './constants';

let dbClient;

let dbOptions = {
    "host": Constants.DATABASE_HOST,
    "port": Constants.DATABASE_PORT,
    "database": Constants.DATABASE_NAME,
    "user": Constants.DATABASE_USERNAME,
    "password": Constants.DATABASE_PASSWORD
};

export default class Postgres {
    constructor() {
        dbClient = new Client(dbOptions);
        dbClient.connect();
    }

    async getRequests() {
        const results = await dbClient.query("select\n" +
            "   object -> 'creationTimestamp' as timestamp,\n" +
            "   object -> 'objectId' as requestId,\n" +
            "   object -> 'Location' as areaOfInterest,\n" +
            "   object -> 'FeatureOfInterest' as featureOfInterest \n" +
            "from\n" +
            "   collections.request r")

        let requests = [];
        for (let row of results.rows) {
            requests.push({
                timestamp: row.timestamp,
                requestId: row.requestid,
                areaOfInterest: row.areaofinterest,
                featureOfInterest: row.featureofinterest
            });
        }

        return requests;
    }

    async getGroupings() {
        const results = await dbClient.query("select\n" +
            "   object -> 'name' as name,\n" +
            "   object -> 'grouping' as grouping,\n" +
            "   object -> 'timestamp' as timestamp,\n" +
            "   object -> 'parentObject' as parentobject \n" +
            "from\n" +
            "   collections.grouping g")
        let groupings = [];

        for (let row of results.rows) {
            if (row.name === 'groupingNotPossible') {
                groupings.push({
                    timestamp: row.timestamp,
                    requestId: JSON.parse(JSON.stringify(row.parentobject)).objectId,
                    grouping: "[]"
                });
            } else {
                groupings.push({
                    timestamp: row.timestamp,
                    requestId: row.parentobject,
                    grouping: JSON.stringify(row.grouping)
                });
            }
        }

        return groupings;
    }
}
