"""
Copyright (C) 2022 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Keeps track of service requests and matching to sensors
"""

from repository.ServiceRequestRepository import ServiceRequestRepository


class ServiceRequest:
    """
    Keep track of service requests and corresponding sensors
    """
    request_matching = {}

    def __init__(self):
        # initialize repository class(es)
        self.service_request_repository = ServiceRequestRepository()
        self.load_service_requests()

    def load_service_requests(self):
        """
        load list of service requests from the db
        """
        aggregation_groups = self.service_request_repository.get_aggregation_groups()
        for line in aggregation_groups:
            request_id = line["request_id"]
            aggregation_id = line["aggregation_id"]
            sensor_id = line["sensor_id"]
            if request_id in self.request_matching:
                if aggregation_id in self.request_matching[request_id]:
                    if sensor_id not in self.request_matching[request_id][aggregation_id]:
                        self.request_matching[request_id][aggregation_id].append(sensor_id)
                else:
                    self.request_matching[request_id][aggregation_id] = []
                    self.request_matching[request_id][aggregation_id].append(sensor_id)
            else:
                self.request_matching[request_id] = {}
                self.request_matching[request_id][aggregation_id] = []
                self.request_matching[request_id][aggregation_id].append(sensor_id)

    def add_new_matching(self, request_id, matching_groups):
        """
        Add a new matching to the db and also store it in the memory
        :param request_id:
        :param matching_groups:
        :return:
        """
        self.request_matching[request_id] = matching_groups
        for aggregation_group in matching_groups:
            sensor_list = matching_groups[aggregation_group]
            for sensor_id in sensor_list:
                self.service_request_repository.match_service_request_to_sensor(request_id, aggregation_group,
                                                                                sensor_id)
