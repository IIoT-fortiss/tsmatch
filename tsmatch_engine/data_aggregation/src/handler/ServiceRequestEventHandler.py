"""
Copyright (C) 2022 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
A class that is dedicated to handling events related with IoT service requests
"""

import uuid
import logging
import os
import json
from collections import defaultdict

from repository.ServiceRequestRepository import ServiceRequestRepository
from repository.OntologyRepository import OntologyRepository
from repository.SensorRepository import SensorRepository
from service.ServiceRequest import ServiceRequest
from util.Neo4jUtil import *


class ServiceRequestEventHandler:
    """
    This class includes operations regarding IoT service requests events
    """

    def __init__(self):
        # initialize repository classes
        self.service_request = ServiceRequest()
        self.service_request_repository = ServiceRequestRepository()
        self.sensor_repository = SensorRepository()
        self.ontology_repository = OntologyRepository()

    def service_request_received(self, service_request, mqtt_client):
        """
        Called when an IoT service request has received.
        Checks the IoT infrastructure for sensors that corresponds to the given service request.
        Subscribes to data from those devices, and continuously aggregate and publish the data
        :param service_request: an IoT service request in JSON format
        :param mqtt_client: MQTT client object
        :return: List of IoT things that corresponds to the given service request
        """
        if 'uuid' not in service_request:
            service_request['uuid'] = str(uuid.uuid4())

        if 'QuantityKind' not in service_request:
            mqtt_client.publish(os.getenv("TOPIC_RESPONSE"), json.dumps({
                "result": False,
                "message": "Service request must include a QuantityKind!"
            }))
            return

        # check if there is a service request with the given ID in the db
        response = self.service_request_repository.get_service_request(service_request["uuid"])
        if len(response) == 0:
            # get aggregation points
            aggregation_points = self.ontology_repository.get_aggregation_points()
            filters = []
            # find aggregation point values inside the request, resolving to the
            # closest ontology leaf node so abbreviations like "temp" → "Temperature"
            for ap in aggregation_points:
                if ap['name'] in service_request:
                    raw = service_request[ap['name']]
                    resolved = self._resolve_to_ontology_leaf(raw, ap['name'])
                    if resolved != raw:
                        logging.info(
                            f"Resolved QuantityKind '{raw}' → '{resolved}' via ontology leaf matching"
                        )
                    filters.append(resolved)

            # find sensors with that are matched to given aggregation points
            sensor_list = []
            for sensor in self.sensor_repository.get_sensors_with_ep(filters):
                sensor_list.append(node_to_json(sensor['s']))

            if len(sensor_list) == 0:
                # Ontology matching found nothing — try name-based fallback
                quantity_kind = service_request.get("QuantityKind") or service_request.get("featureOfInterest", "")
                if quantity_kind:
                    for sensor in self.sensor_repository.get_sensors_by_name_containing(quantity_kind):
                        sensor_list.append(node_to_json(sensor['s']))
                    if sensor_list:
                        logging.warning(
                            f"Ontology matching returned 0 sensors for '{quantity_kind}'; "
                            f"name-based fallback found {len(sensor_list)} sensor(s). "
                            "Run semantic_matchmaking to fix ontology links."
                        )

            if len(sensor_list) == 0:
                # no matching sensors
                logging.info("No sensor found with the given requirements")
                mqtt_client.publish(os.getenv("TOPIC_RESPONSE"), json.dumps({
                    "result": False,
                    "message": "No sensor found with the given requirements"
                }))
            else:
                # store the matching result and publish it over response topic
                self.service_request_repository.store_service_request(service_request)
                logging.info("Matching is successful! " + str(len(sensor_list)) +
                             " sensor(s) satisfy the given requirements.")

                if "location" in service_request:
                    matching_groups = self.group_by_location(sensor_list, service_request["location"])
                else:
                    matching_groups = self.group_by_location(sensor_list, "Per-device")

                mqtt_client.publish(os.getenv("TOPIC_RESPONSE"), json.dumps({
                    "result": True,
                    "grouping": {
                        service_request['uuid']: matching_groups
                    }
                }))
                self.service_request.add_new_matching(request_id=service_request['uuid'],
                                                      matching_groups=matching_groups)
        else:
            logging.warning("There is already a service request with the given uuid! Re-sending matching response.")
            if service_request['uuid'] in self.service_request.request_matching:
                matching_groups = self.service_request.request_matching[service_request['uuid']]
                mqtt_client.publish(os.getenv("TOPIC_RESPONSE"), json.dumps({
                    "result": True,
                    "grouping": {service_request['uuid']: matching_groups}
                }))
            else:
                mqtt_client.publish(os.getenv("TOPIC_RESPONSE"), json.dumps({
                    "result": False,
                    "message": "Request exists in DB but has no active sensor matching. Delete and resubmit."
                }))

    def _resolve_to_ontology_leaf(self, value: str, aggregation_point: str) -> str:
        """
        Resolve a raw QuantityKind value to the closest ontology leaf node name
        under the given aggregation point, using case-insensitive substring matching.

        Priority:
          1. Exact match (case-insensitive): "temperature" → "Temperature"
          2. Filter is substring of leaf name: "temp" → "Temperature"
          3. Leaf name is substring of filter: "AmbientTemperature" ⊂ "ambient temperature sensor"
        Falls back to the raw value unchanged if nothing matches.
        """
        try:
            children = self.ontology_repository.get_leaf_children(aggregation_point)
        except Exception:
            return value

        lower = value.lower().strip()

        for child in children:
            if child['name'].lower() == lower:
                return child['name']

        for child in children:
            if lower in child['name'].lower():
                return child['name']

        for child in children:
            if child['name'].lower() in lower:
                return child['name']

        return value

    def group_by_location(self, sensor_list, location):
        location_based_grouping = {}
        aggregation_id = 0
        aggregation_group_list = []

        loc_norm = location.lower().replace("-", "").replace(" ", "")
        is_site_group = loc_norm in ("fitiot", "fitiotlab", "fitiotelab")
        is_granular_group = location in ("Per-room", "Per-floor", "Per-building", "Per-device")

        # If the location names a specific node (e.g. "FIT-IoT m3-13" or "FIT-IoT-m3-13"),
        # extract the node identifier after stripping the site prefix so we can filter
        # sensors to only those physically at that node.
        node_filter = None
        if not is_granular_group and not is_site_group:
            stripped = location
            for prefix in ("FIT-IoT-LAB", "FIT-IoT", "FIT IoT-LAB", "FIT IoT"):
                if stripped.lower().startswith(prefix.lower()):
                    stripped = stripped[len(prefix):].strip(" -_,")
                    break
            if stripped:
                node_filter = stripped.lower()
                logging.info(f"Location '{location}' → node filter '{node_filter}'")

        for sensor in sensor_list:
            location_result = self.sensor_repository.get_sensor_location(sensor["objectId"])
            if location_result:
                raw_location = location_result[0]
                sensor_location = {
                    "room": raw_location["room"]["name"],
                    "floor": raw_location["floor"]["name"],
                    "building": {
                        "name": raw_location["building"]["name"],
                        "address": raw_location["building"]["address"]
                    }
                }
            else:
                sensor_location = {
                    "room": "Unknown",
                    "floor": "Unknown",
                    "building": {"name": "Unknown", "address": "unknown"}
                }
            sensor["location"] = sensor_location

            # Filter: skip sensors not at the requested node
            if node_filter:
                room_lower = sensor_location["room"].lower()
                obj_lower = sensor.get("objectId", "").lower()
                if not (node_filter in room_lower or room_lower in node_filter
                        or node_filter in obj_lower):
                    continue

            if location == "Per-room":
                group = sensor_location["building"]["address"] + " - " + \
                        sensor_location["floor"] + " - " + \
                        sensor_location["room"]
            elif location == "Per-floor":
                group = sensor_location["building"]["address"] + " - " + \
                        sensor_location["floor"]
            elif location == "Per-building":
                group = sensor_location["building"]["address"]
            elif is_site_group:
                # All sensors at the same FIT IoT-LAB site → one group per site.
                group = (
                    sensor_location["building"]["name"]
                    + " - "
                    + sensor_location["building"]["address"]
                )
            else:
                group = sensor_location["building"]["address"] + " - " + \
                        sensor_location["floor"] + " - " + \
                        sensor_location["room"] + " - " + \
                        sensor["objectId"]

            if group not in aggregation_group_list:
                aggregation_group_list.append(group)
                location_based_grouping[aggregation_id] = {}
                location_based_grouping[aggregation_id]["sensor_list"] = []
                location_based_grouping[aggregation_id]["location"] = group
                aggregation_id += 1

            location_based_grouping[aggregation_group_list.index(group)]["sensor_list"].append(sensor["objectId"])

        return location_based_grouping

    def delete_service_request(self, request):
        """
        delete a given service request
        :param request:
        :return:
        """
        if "requestId" not in request:
            return

        # check if such a service request exists and delete it
        self.service_request_repository.delete_service_request(request["requestId"])
        if request["requestId"] in self.service_request.request_matching:
            # delete it from the matching queue as well
            del self.service_request.request_matching[request["requestId"]]
