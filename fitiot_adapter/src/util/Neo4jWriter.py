"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Writes FIT IoT-LAB sensor and location data directly to Neo4j so the
TSMatch engine can match service requests to FIT-IoT sensors without
going through the Coaty thing_discovery agent.

Graph schema written:
  (Sensor)-[:ATTACHED_TO]->(Thing)-[:AT_LOCATION]->
  (Room:Location)-[:AT_LOCATION]->(Floor:Location)-[:AT_LOCATION]->(Building:Location)
  (Sensor)-[:INSTANCE_OF]->(Ontology)
"""

import logging
import os

_driver = None
_disabled = False  # set True after first auth failure so we don't warn 20× per startup


def _get_driver():
    global _driver, _disabled
    if _disabled:
        return None
    if _driver is not None:
        return _driver
    _disabled = False  # reset on each new connection attempt
    host = os.getenv("NEO4J_HOST")
    if not host:
        return None
    try:
        from neo4j import GraphDatabase
        uri = f"bolt://{host}:{os.getenv('NEO4J_PORT', '7687')}"
        username = os.getenv("NEO4J_USERNAME", "neo4j")
        password = os.getenv("NEO4J_PASSWORD", "")
        # Empty password → Neo4j auth is disabled; pass auth=None so the driver
        # doesn't send a basic-auth token missing the `credentials` field.
        auth = (username, password) if password else None
        _driver = GraphDatabase.driver(uri, auth=auth)
        logging.info(f"[Neo4jWriter] Connected to Neo4j at {uri} (auth={'basic' if auth else 'none'})")
    except Exception as exc:
        logging.warning(f"[Neo4jWriter] Could not connect to Neo4j: {exc}")
    return _driver


# Single idempotent Cypher that creates the full sensor/thing/location chain.
# ATTACHED_TO direction: Sensor→Thing (semantic_matchmaking expects (s)-[:ATTACHED_TO]->(t:Thing)).
# INSTANCE_OF: Sensor→Ontology (data_aggregation's get_sensors_with_ep requires this link).
_UPSERT_CYPHER = """
MERGE (b:Building:Location {name: $building_name, address: $building_address})
MERGE (f:Floor:Location {name: $floor_name})-[:AT_LOCATION]->(b)
MERGE (r:Room:Location {name: $room_name})-[:AT_LOCATION]->(f)
MERGE (t:Thing {objectId: $thing_id})
  SET t.name = $thing_name, t.title = $thing_name, t.objectId = $thing_id
MERGE (t)-[:AT_LOCATION]->(r)
MERGE (s:Sensor {objectId: $sensor_id})
  SET s.name            = $sensor_name,
      s.objectId        = $sensor_id,
      s.parentObjectId  = $thing_id,
      s.thing_objectId  = $thing_id,
      s.source          = $thing_id,
      s.unitOfMeasurement_name = $unit_name,
      s.description     = $description
MERGE (s)-[:ATTACHED_TO]->(t)
MERGE (o:Ontology {name: $ontology_name})
MERGE (s)-[:INSTANCE_OF]->(o)
"""


def upsert_sensor(
    sensor_id: str,
    sensor_name: str,
    thing_id: str,
    thing_name: str,
    unit_name: str,
    description: str,
    building_name: str,
    building_address: str,
    floor_name: str,
    room_name: str,
    ontology_name: str = "",
) -> bool:
    """
    Write (or update) a sensor and its full location chain in Neo4j.
    Returns True on success, False if Neo4j is not configured or the write fails.
    """
    driver = _get_driver()
    if driver is None:
        return False
    try:
        with driver.session() as session:
            session.run(
                _UPSERT_CYPHER,
                building_name=building_name,
                building_address=building_address,
                floor_name=floor_name,
                room_name=room_name,
                thing_id=thing_id,
                thing_name=thing_name,
                sensor_id=sensor_id,
                sensor_name=sensor_name,
                unit_name=unit_name,
                description=description,
                ontology_name=ontology_name or sensor_name,
            )
        logging.debug(f"[Neo4jWriter] Upserted {sensor_id}")
        return True
    except Exception as exc:
        logging.warning(f"[Neo4jWriter] Failed to upsert {sensor_id}: {exc}")
        if "Unauthorized" in str(exc) or "credentials" in str(exc):
            global _disabled
            _disabled = True
            logging.warning(
                "[Neo4jWriter] Auth failed — disabling Neo4j writes. "
                "Set NEO4J_PASSWORD in .env or clear NEO4J_HOST to suppress this."
            )
        return False


def get_sensor_ids_by_prefix(prefix: str) -> set:
    """Return objectIds of all Sensor nodes whose objectId starts with prefix."""
    driver = _get_driver()
    if driver is None:
        return set()
    try:
        with driver.session() as session:
            result = session.run(
                "MATCH (s:Sensor) WHERE s.objectId STARTS WITH $prefix RETURN s.objectId AS oid",
                prefix=prefix,
            )
            return {record["oid"] for record in result}
    except Exception as exc:
        logging.warning(f"[Neo4jWriter] get_sensor_ids_by_prefix failed: {exc}")
        return set()


def delete_sensor(sensor_id: str) -> bool:
    """
    Remove a Sensor node and all its relationships from Neo4j.
    Also deletes the owning Thing if it has no remaining sensors.
    """
    driver = _get_driver()
    if driver is None:
        return False
    try:
        with driver.session() as session:
            session.run(
                """
                MATCH (s:Sensor {objectId: $sensor_id})
                OPTIONAL MATCH (s)-[:ATTACHED_TO]->(t:Thing)
                DETACH DELETE s
                WITH t
                WHERE t IS NOT NULL AND NOT EXISTS { MATCH (:Sensor)-[:ATTACHED_TO]->(t) }
                DETACH DELETE t
                """,
                sensor_id=sensor_id,
            )
        logging.debug(f"[Neo4jWriter] Deleted {sensor_id}")
        return True
    except Exception as exc:
        logging.warning(f"[Neo4jWriter] Failed to delete {sensor_id}: {exc}")
        return False


def close():
    global _driver
    if _driver:
        _driver.close()
        _driver = None
