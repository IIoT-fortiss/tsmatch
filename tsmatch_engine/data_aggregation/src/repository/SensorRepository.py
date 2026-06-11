"""
Copyright (C) 2022 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Sensor related db operations
"""


from repository.BaseRepository import BaseRepository


class SensorRepository(BaseRepository):
    """
    This class encapsulates sensors related db operations
    """
    def get_sensors_with_ep(self, ontology_nodes):
        """
        Get sensors that are attached to the given ontology nodes
        :param ontology_nodes: list of ontology node names
        """
        query = ""
        variables = {}

        for index in range(len(ontology_nodes)):
            query += "match (s:Sensor)-[r]-(o:Ontology) where o.name = $variable" + str(index)
            if index != len(ontology_nodes) - 1:
                query += " with s "
            else:
                query += " return s"
            variables["variable" + str(index)] = ontology_nodes[index]

        if len(query) > 0:
            return self.run_query(query, variables)

        return []

    def get_sensors_by_name_containing(self, keyword):
        """
        Fallback: find sensors whose name or connected Thing's name contains the keyword.
        Used when ontology-based matching returns 0 results.
        :param keyword: e.g. "Temperature"
        """
        return self.run_query(
            "match (s:Sensor) "
            "optional match (s)--(t:Thing) "
            "where toLower(coalesce(s.name, '')) contains toLower($keyword) "
            "   or toLower(coalesce(t.name, '')) contains toLower($keyword) "
            "   or toLower(coalesce(t.title, '')) contains toLower($keyword) "
            "return s",
            {"keyword": keyword}
        )

    def get_all_sensors(self):
        """
        Get a list of all sensors
        """
        return self.run_query(
            "match (s:Sensor)-(t:Thing) return s as sensor, t as thing", {}
        )

    def get_sensor_location(self, sensor_object_id):
        """
        get location of a given sensor
        :param sensor_object_id: sensor object id
        """
        return self.run_query(
            "match (s:Sensor {objectId: $objectId})-[]-(:Thing)-[]-(r:Room)-[]-(f:Floor)-[]-(b:Building) "
            "return r as room, f as floor, b as building", {
                "objectId": sensor_object_id
            }
        )
