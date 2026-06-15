"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (b.hasOwnProperty(p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Neo4jAdapter = void 0;
var db_1 = require("@coaty/core/db");
var neo4j = require("neo4j-driver");
var runtime_node_1 = require("@coaty/core/runtime-node");
var Neo4jAdapter = (function (_super) {
    __extends(Neo4jAdapter, _super);
    function Neo4jAdapter(connectionInfo) {
        var _this = _super.call(this, connectionInfo) || this;
        _this.connectionInfo = connectionInfo;
        Neo4jAdapter._driver = neo4j.driver(connectionInfo.connectionString, neo4j.auth.basic(connectionInfo.connectionOptions.NEO4J_USERNAME, connectionInfo.connectionOptions.NEO4J_PASSWORD), { encrypted: false });
        _this.registerExtension("initDatabase");
        _this.registerExtension("runQuery");
        return _this;
    }
    Neo4jAdapter.prototype.initDatabase = function (dbInfo) {
        return __awaiter(this, void 0, void 0, function () {
            var database, createDb, user, createUser;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, this.runQuery("show databases where name=$db_name", {
                            db_name: dbInfo.connectionOptions.NEO4J_DATABASE
                        })];
                    case 1:
                        database = _a.sent();
                        if (database == false) {
                            createDb = this.createDatabase(dbInfo.connectionOptions.NEO4J_DATABASE);
                            if (!createDb) {
                                runtime_node_1.NodeUtils.logError("Neo4J database creation is failed! Exiting...");
                                process.exit(1);
                            }
                        }
                        return [4, this.runQuery("show users where user=$username", {
                                username: dbInfo.connectionOptions.NEO4J_USERNAME
                            })];
                    case 2:
                        user = _a.sent();
                        if (!user) {
                            createUser = this.createUser(dbInfo.connectionOptions.NEO4J_USERNAME, dbInfo.connectionOptions.NEO4J_PASSWORD);
                            if (!createUser) {
                                runtime_node_1.NodeUtils.logError("Couldn't create the db user! Exiting...");
                                process.exit(1);
                            }
                        }
                        return [4, this.createConstraints()];
                    case 3:
                        _a.sent();
                        return [4, this.createIndexes()];
                    case 4:
                        _a.sent();
                        runtime_node_1.NodeUtils.logInfo("Database initialization is done!");
                        return [2];
                }
            });
        });
    };
    Neo4jAdapter.prototype.createConstraints = function () {
        return __awaiter(this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, this.runQuery("create constraint constraint_sensor_objectId if not exists\n            for (s:Sensor) require s.objectId is unique", {})];
                    case 1:
                        _a.sent();
                        return [4, this.runQuery("create constraint constraint_thing_objectId if not exists\n            for (t:Thing) require t.objectId is unique", {})];
                    case 2:
                        _a.sent();
                        return [2];
                }
            });
        });
    };
    Neo4jAdapter.prototype.createIndexes = function () {
        return __awaiter(this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, this.runQuery("CREATE INDEX index_sensor_objectId IF NOT EXISTS FOR (s:Sensor) ON (s.objectId)", {})];
                    case 1:
                        _a.sent();
                        return [4, this.runQuery("CREATE INDEX index_thing_objectId IF NOT EXISTS FOR (t:Thing) ON (t.objectId)", {})];
                    case 2:
                        _a.sent();
                        return [2];
                }
            });
        });
    };
    Neo4jAdapter.prototype.createDatabase = function (dbName) {
        return __awaiter(this, void 0, void 0, function () {
            var result;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, this.runQuery("create database $dbName", {
                            dbName: dbName
                        })];
                    case 1:
                        result = _a.sent();
                        if (!result) {
                        }
                        return [2, true];
                }
            });
        });
    };
    Neo4jAdapter.prototype.createUser = function (dbUser, dbPassword) {
        return __awaiter(this, void 0, void 0, function () {
            var result;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0: return [4, this.runQuery("CREATE USER $user SET PASSWORD $password", {
                            user: dbUser,
                            password: dbPassword
                        })];
                    case 1:
                        result = _a.sent();
                        return [2, result];
                }
            });
        });
    };
    Neo4jAdapter.prototype.runQuery = function (query, parameters) {
        return __awaiter(this, void 0, void 0, function () {
            var session, results, error_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        if (!query) {
                            console.warn("Invalid must not be empty!");
                            return [2, false];
                        }
                        session = Neo4jAdapter._driver.session({
                            database: this.connectionInfo.connectionOptions.NEO4J_DATABASE,
                            defaultAccessMode: neo4j.session.WRITE
                        });
                        results = null;
                        _a.label = 1;
                    case 1:
                        _a.trys.push([1, 3, 4, 6]);
                        return [4, session.run(query, parameters)];
                    case 2:
                        results = _a.sent();
                        return [3, 6];
                    case 3:
                        error_1 = _a.sent();
                        console.error("An error occurred during query execution: ", error_1);
                        return [3, 6];
                    case 4: return [4, session.close()];
                    case 5:
                        _a.sent();
                        return [7];
                    case 6:
                        if (!results || !results.records) {
                            console.warn("Result is empty");
                            return [2, false];
                        }
                        return [2, results.records];
                }
            });
        });
    };
    return Neo4jAdapter;
}(db_1.DbAdapterBase));
exports.Neo4jAdapter = Neo4jAdapter;

//# sourceMappingURL=Neo4jAdapter.js.map
