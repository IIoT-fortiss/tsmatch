#!/bin/bash

echo -e "$(date -u): Stopping TSMatch containers...."

# stop broker container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep broker)" == "broker" ]]; then
  echo -e "$(date -u): Stopping broker container..."
  docker stop broker &>/dev/null
  docker rm -f broker &>/dev/null
  echo -e "$(date -u): broker container is stopped."
fi

# stop neo4j_graphdb container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep neo4j_graphdb)" == "neo4j_graphdb" ]]; then
  echo -e "$(date -u): Stopping neo4j_graphdb container..."
  docker stop neo4j_graphdb &>/dev/null
  docker rm -f neo4j_graphdb &>/dev/null
  echo -e "$(date -u): neo4j_graphdb container is stopped."
fi

# stop thing_discovery container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep thing_discovery)" == "thing_discovery" ]]; then
  echo -e "$(date -u): Stopping thing_discovery container..."
  docker stop thing_discovery &>/dev/null
  docker rm -f thing_discovery &>/dev/null
  echo -e "$(date -u): thing_discovery container is stopped."
fi

# stop semantic_matchmaking container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep semantic_matchmaking)" == "semantic_matchmaking" ]]; then
  echo -e "$(date -u): Stopping semantic_matchmaking container..."
  docker stop semantic_matchmaking &>/dev/null
  docker rm -f semantic_matchmaking &>/dev/null
  echo -e "$(date -u): semantic_matchmaking container is stopped."
fi

# stop data_aggregation container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep data_aggregation)" == "data_aggregation" ]]; then
  echo -e "$(date -u): Stopping data_aggregation container..."
  docker stop data_aggregation &>/dev/null
  docker rm -f data_aggregation &>/dev/null
  echo -e "$(date -u): data_aggregation container is stopped."
fi

# stop esi container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep esi)" == "esi" ]]; then
  echo -e "$(date -u): Stopping esi container..."
  docker stop esi &>/dev/null
  docker rm -f esi &>/dev/null
  echo -e "$(date -u): esi container is stopped."
fi

# stop ontology_interface container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep ontology_interface)" == "ontology_interface" ]]; then
  echo -e "$(date -u): Stopping ontology_interface container..."
  docker stop ontology_interface &>/dev/null
  docker rm -f ontology_interface &>/dev/null
  echo -e "$(date -u): ontology_interface container is stopped."
fi

# stop service_registry container if it is running
if [[ "$(docker ps -a --format "{{.Names}}" | grep service_registry)" == "service_registry" ]]; then
  echo -e "$(date -u): Stopping service_registry container..."
  docker stop service_registry &>/dev/null
  docker rm -f service_registry &>/dev/null
  echo -e "$(date -u): service_registry container is stopped."
fi
